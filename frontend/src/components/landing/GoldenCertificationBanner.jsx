import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  GraduationCap,
  Sparkles,
} from "lucide-react";

import useAuth from "../../hooks/useAuth";
import { apiRequest, publicApiRequest } from "../../utils/api";
import "./GoldenCertificationBanner.css";

export default function GoldenCertificationBanner() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [availability, setAvailability] = useState(null);
  const [application, setApplication] = useState(null);
  const [loadingAvailability, setLoadingAvailability] = useState(true);
  const [loadingApplication, setLoadingApplication] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const loadAvailability = useCallback(async () => {
    setLoadingAvailability(true);
    setError("");

    try {
      const result = await publicApiRequest(
        "/api/certifications/availability"
      );
      setAvailability(result.availability);
    } catch (requestError) {
      console.error("Could not load certification availability:", requestError);
      setError("Seat availability could not be checked. Please try again.");
    } finally {
      setLoadingAvailability(false);
    }
  }, []);

  useEffect(() => {
    loadAvailability();
  }, [loadAvailability]);

  useEffect(() => {
    if (authLoading) {
      return;
    }

    if (!user) {
      setApplication(null);
      setLoadingApplication(false);
      return;
    }

    let active = true;
    setLoadingApplication(true);

    apiRequest("/api/certifications/applications/me")
      .then(({ application: currentApplication }) => {
        if (active) {
          setApplication(currentApplication);
        }
      })
      .catch((requestError) => {
        console.error("Could not load certification application:", requestError);
        if (active) {
          setError("Your application status could not be checked. Please retry.");
        }
      })
      .finally(() => {
        if (active) {
          setLoadingApplication(false);
        }
      });

    return () => {
      active = false;
    };
  }, [authLoading, user]);

  const handleAction = async () => {
    if (!user) {
      navigate("/auth/sign-in", {
        state: { from: { pathname: "/" } },
      });
      return;
    }

    if (!availability || submitting || loadingApplication) {
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const intent =
        availability.remainingSeats === 0 ? "waitlist" : "apply";
      const result = await apiRequest(
        "/api/certifications/applications",
        {
          method: "POST",
          body: JSON.stringify({ intent }),
        }
      );

      setApplication(result.application);
      setAvailability(result.availability);
    } catch (requestError) {
      console.error("Could not submit certification application:", requestError);
      setError(requestError.message || "Your request could not be submitted.");

      if (requestError.status === 409) {
        await loadAvailability();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const actionLabel = () => {
    if (loadingAvailability || authLoading || loadingApplication) {
      return "Checking availability";
    }
    if (submitting) {
      return "Submitting request";
    }
    if (application?.status === "confirmed") {
      return "Seat confirmed";
    }
    if (application?.status === "pending") {
      return "Application under review";
    }
    if (application?.status === "waitlisted") {
      return "You’re on the waitlist";
    }
    if (!availability) {
      return "Availability unavailable";
    }
    return availability.remainingSeats === 0
      ? "Join the Waitlist"
      : "Apply for Exclusive Access";
  };

  const hasApplication = Boolean(application);
  const isComplete =
    application?.status === "confirmed" ||
    application?.status === "pending" ||
    application?.status === "waitlisted";
  const disabled =
    loadingAvailability ||
    authLoading ||
    loadingApplication ||
    submitting ||
    isComplete ||
    !availability;

  return (
    <section
      className="golden-certification"
      aria-labelledby="golden-certification-title"
    >
      <div className="container">
        <div className="golden-certification__panel">
          <div
            className="golden-certification__ornament"
            aria-hidden="true"
          />

          <div className="golden-certification__content">
            <div className="golden-certification__eyebrow">
              <Sparkles size={15} strokeWidth={1.8} aria-hidden="true" />
              <span>EXCLUSIVE PORTFOLIO MEMBER BENEFIT</span>
            </div>

            <div className="golden-certification__main">
              <div className="golden-certification__copy">
                <h2 id="golden-certification-title">
                  Harvard AI Certification Courses
                </h2>
                <p className="golden-certification__description">
                  Elevate your professional portfolio with AI certification
                  courses from Harvard and strengthen your skills for the
                  future of work.
                </p>
                <p className="golden-certification__member-note">
                  Strictly reserved for WestForce Portfolio users.
                </p>
              </div>

              <div className="golden-certification__offer">
                <div className="golden-certification__cap" aria-hidden="true">
                  <GraduationCap size={34} strokeWidth={1.5} />
                </div>

                <div className="golden-certification__seat-label">
                  ONLY 10 SEATS PER MONTH
                </div>

                <p className="golden-certification__availability" aria-live="polite">
                  {loadingAvailability
                    ? "Checking confirmed seats…"
                    : availability
                      ? availability.remainingSeats > 0
                        ? `${availability.remainingSeats} of 10 seats currently available`
                        : "All confirmed seats for this month are filled"
                      : "Availability is temporarily unavailable"}
                </p>

                <div className="golden-certification__status-slot" aria-live="polite">
                  {application?.status === "pending" && (
                    <p className="golden-certification__application-status">
                      <Clock3 size={15} aria-hidden="true" />
                      Your application is awaiting review.
                    </p>
                  )}
                  {application?.status === "confirmed" && (
                    <p className="golden-certification__application-status">
                      <CheckCircle2 size={15} aria-hidden="true" />
                      Your seat has been confirmed.
                    </p>
                  )}
                  {application?.status === "waitlisted" && (
                    <p className="golden-certification__application-status">
                      <Clock3 size={15} aria-hidden="true" />
                      We’ll contact you if a seat becomes available.
                    </p>
                  )}
                </div>

                <button
                  className="golden-certification__button"
                  type="button"
                  onClick={handleAction}
                  disabled={disabled}
                >
                  <span>{actionLabel()}</span>
                  {!isComplete && (
                    <ArrowRight size={17} aria-hidden="true" />
                  )}
                </button>

                {error && (
                  <div className="golden-certification__error" role="alert">
                    <span>{error}</span>
                    <button type="button" onClick={loadAvailability}>
                      Retry
                    </button>
                  </div>
                )}

                {hasApplication && (
                  <p className="golden-certification__application-note">
                    {application.status === "pending"
                      ? "Applications are reviewed by the WestForce team."
                      : application.status === "waitlisted"
                        ? "Waitlist status is for this month only."
                        : "Reserved for WestForce Portfolio members."}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
