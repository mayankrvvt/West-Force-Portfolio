import { useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import Button from "../common/Button";
import { publicNavigation } from "../../constants/navigation";

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="navbar">
      <div className="navbar-inner">

        <Link to="/" className="brand" onClick={closeMenu}>
          <img
            src="/favicon.png"
            alt="WestForce"
          />

          <span>WestForce Portfolio</span>
        </Link>

        <div
          id="primary-navigation"
          className={`navbar-menu ${menuOpen ? "is-open" : ""}`}
        >
          <nav className="nav-links" aria-label="Main navigation">
            {publicNavigation.map((item) => (
              <Link
                key={item.label}
                to={item.href}
                onClick={closeMenu}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="nav-actions">
            <Link to="/auth/sign-in" onClick={closeMenu}>
              <Button variant="secondary">
                Sign in
              </Button>
            </Link>

            <Link to="/auth/sign-up" onClick={closeMenu}>
              <Button>
                Get started
              </Button>
            </Link>
          </div>
        </div>

        <button
          className="navbar-menu-toggle"
          type="button"
          aria-controls="primary-navigation"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setMenuOpen((isOpen) => !isOpen)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
    </header>
  );
}