const express = require("express");
const CertificationApplication = require("../models/CertificationApplication");
const authenticateUser = require("../middleware/authMiddleware");

const router = express.Router();
const MONTHLY_SEAT_LIMIT = 10;

function getCurrentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function isValidMonth(month) {
  return typeof month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

async function getAvailability(month = getCurrentMonth()) {
  const confirmedSeats = await CertificationApplication.countDocuments({
    month,
    status: "confirmed",
  });

  return {
    month,
    confirmedSeats,
    monthlySeatLimit: MONTHLY_SEAT_LIMIT,
    remainingSeats: Math.max(0, MONTHLY_SEAT_LIMIT - confirmedSeats),
  };
}

function isDuplicateKeyError(error) {
  return error && error.code === 11000;
}

function isAdministrator(req, res) {
  if (req.user.admin === true) {
    return true;
  }

  res.status(403).json({
    message: "Administrator access is required.",
  });
  return false;
}

router.get("/availability", async (req, res) => {
  try {
    const availability = await getAvailability();
    return res.status(200).json({ availability });
  } catch (error) {
    console.error("Could not load certification seat availability:", error);
    return res.status(500).json({
      message: "Could not load certification seat availability.",
    });
  }
});

router.get("/applications", authenticateUser, async (req, res) => {
  if (!isAdministrator(req, res)) {
    return;
  }

  const month = req.query.month || getCurrentMonth();
  const status = req.query.status || "pending";
  const limit = Number(req.query.limit || 50);
  const offset = Number(req.query.offset || 0);

  if (!isValidMonth(month)) {
    return res.status(400).json({
      message: "Month must use the YYYY-MM format.",
    });
  }
  if (!["pending", "waitlisted", "confirmed"].includes(status)) {
    return res.status(400).json({
      message: "Status must be pending, waitlisted, or confirmed.",
    });
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({
      message: "Limit must be an integer between 1 and 100.",
    });
  }
  if (!Number.isInteger(offset) || offset < 0) {
    return res.status(400).json({
      message: "Offset must be a non-negative integer.",
    });
  }

  try {
    const applications = await CertificationApplication.find({
      month,
      status,
    })
      .select("firebaseUid email month status seat confirmedAt createdAt")
      .sort({ createdAt: 1 })
      .skip(offset)
      .limit(limit)
      .lean();

    return res.status(200).json({
      applications,
      pagination: { month, status, limit, offset },
    });
  } catch (error) {
    console.error("Could not load certification applications:", error);
    return res.status(500).json({
      message: "Could not load certification applications.",
    });
  }
});

router.get("/applications/me", authenticateUser, async (req, res) => {
  try {
    const application = await CertificationApplication.findOne({
      firebaseUid: req.user.uid,
      month: getCurrentMonth(),
    })
      .select("month status seat confirmedAt createdAt")
      .lean();

    return res.status(200).json({ application });
  } catch (error) {
    console.error("Could not load certification application:", error);
    return res.status(500).json({
      message: "Could not load your certification application.",
    });
  }
});

router.post("/applications", authenticateUser, async (req, res) => {
  const intent = req.body.intent;

  if (intent !== "apply" && intent !== "waitlist") {
    return res.status(400).json({
      message: "Choose either apply or waitlist.",
    });
  }

  if (!req.user.email) {
    return res.status(400).json({
      message: "An email address is required to apply.",
    });
  }

  try {
    const month = getCurrentMonth();
    const existing = await CertificationApplication.findOne({
      firebaseUid: req.user.uid,
      month,
    });

    if (existing?.status === "confirmed") {
      return res.status(200).json({
        application: existing,
        availability: await getAvailability(month),
      });
    }

    const availability = await getAvailability(month);
    if (intent === "waitlist" && availability.remainingSeats > 0) {
      return res.status(409).json({
        message: "There are still confirmed seats available this month.",
        availability,
      });
    }

    const status =
      intent === "waitlist" || availability.remainingSeats === 0
        ? "waitlisted"
        : "pending";

    let application;
    try {
      application = await CertificationApplication.findOneAndUpdate(
        {
          firebaseUid: req.user.uid,
          month,
          status: { $in: ["pending", "waitlisted"] },
        },
        {
          $set: { status },
          $setOnInsert: {
            firebaseUid: req.user.uid,
            email: req.user.email,
            month,
          },
        },
        {
          new: true,
          upsert: true,
          runValidators: true,
        }
      );
    } catch (error) {
      if (!isDuplicateKeyError(error)) {
        throw error;
      }

      application = await CertificationApplication.findOne({
        firebaseUid: req.user.uid,
        month,
      });
    }

    return res.status(existing ? 200 : 201).json({
      application,
      availability: await getAvailability(month),
    });
  } catch (error) {
    console.error("Could not submit certification application:", error);
    return res.status(500).json({
      message: "Could not submit your certification application.",
    });
  }
});

router.post(
  "/applications/:firebaseUid/confirm",
  authenticateUser,
  async (req, res) => {
    if (!isAdministrator(req, res)) {
      return;
    }

    const month = req.body.month || getCurrentMonth();
    if (!isValidMonth(month)) {
      return res.status(400).json({
        message: "Month must use the YYYY-MM format.",
      });
    }

    try {
      const filter = {
        firebaseUid: req.params.firebaseUid,
        month,
        status: { $in: ["pending", "waitlisted"] },
      };

      let application = await CertificationApplication.findOne({
        firebaseUid: req.params.firebaseUid,
        month,
      });

      if (!application) {
        return res.status(404).json({
          message: "Certification application not found.",
        });
      }

      if (application.status !== "confirmed") {
        for (let seat = 1; seat <= MONTHLY_SEAT_LIMIT; seat += 1) {
          try {
            application = await CertificationApplication.findOneAndUpdate(
              filter,
              {
                $set: {
                  status: "confirmed",
                  seat,
                  confirmedAt: new Date(),
                },
              },
              { new: true, runValidators: true }
            );

            if (application) {
              break;
            }

            application = await CertificationApplication.findOne({
              firebaseUid: req.params.firebaseUid,
              month,
            });
            if (application.status === "confirmed") {
              break;
            }
          } catch (error) {
            if (!isDuplicateKeyError(error)) {
              throw error;
            }
          }
        }
      }

      if (application.status !== "confirmed") {
        application = await CertificationApplication.findOneAndUpdate(
          {
            firebaseUid: req.params.firebaseUid,
            month,
            status: "pending",
          },
          { $set: { status: "waitlisted" } },
          { new: true }
        );

        return res.status(409).json({
          message: "All 10 confirmed seats for this month are filled.",
          application,
          availability: await getAvailability(month),
        });
      }

      return res.status(200).json({
        application,
        availability: await getAvailability(month),
      });
    } catch (error) {
      console.error("Could not confirm certification application:", error);
      return res.status(500).json({
        message: "Could not confirm the certification application.",
      });
    }
  }
);

module.exports = router;
