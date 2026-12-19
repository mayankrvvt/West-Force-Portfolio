import { useApp } from "../../app/providers";
import "../../styles/payment-modal.css";

export default function PaymentModal() {
  const { paymentModal, closePaymentModal } = useApp();

  if (!paymentModal.open) {
    return null;
  }

  return (
    <div
      className="payment-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          closePaymentModal();
        }
      }}
    >
      <section
        className="payment-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-modal-title"
      >
        <button
          className="payment-modal-close"
          type="button"
          onClick={closePaymentModal}
          aria-label="Close"
        >
          ×
        </button>

        <p className="payment-modal-eyebrow">WESTFORCE MEMBERSHIP</p>
        <h2 id="payment-modal-title">Checkout temporarily unavailable</h2>
        <p className="payment-modal-description">
          Stripe checkout is disabled for now. You can publish your portfolio
          at no cost using the Publish Portfolio button. Existing paid-feature
          access is unchanged.
        </p>
      </section>
    </div>
  );
}
