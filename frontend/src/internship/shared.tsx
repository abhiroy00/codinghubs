import { Link } from "react-router-dom";
import { WHATSAPP } from "../pages/free-session/data";
export function Breadcrumb() {
  return (
    <nav className="ip-breadcrumb" aria-label="Breadcrumb">
      <Link to="/">Home</Link>
      <span aria-hidden="true">/</span>
      <span>Internship</span>
    </nav>
  );
}
export function ApplyLink({
  program = "industrial internship training",
  duration = "",
  label = "WhatsApp enquiry",
  secondary = false,
}: {
  program?: string;
  duration?: string;
  label?: string;
  secondary?: boolean;
}) {
  const text = `Hello Coding Hubs, I am interested in ${program}${duration ? ` for ${duration} months` : ""}. Please share the eligibility, fees or stipend terms, batch details and learning mode.`;
  return (
    <a
      className={`ip-btn${secondary ? " ip-btn-secondary" : ""}`}
      href={`https://wa.me/${WHATSAPP.number}?text=${encodeURIComponent(text)}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      {label} <span aria-hidden="true">↗</span>
    </a>
  );
}
