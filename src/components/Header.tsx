import { Link, useLocation } from "react-router-dom";
import { marketingAppUrl } from "../config";
import Logo from "./Logo";

export default function Header() {
  const { pathname } = useLocation();
  const onHome = pathname === "/";

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link to="/" className="site-header__brand" aria-label="Ορθόλεξο — αρχική">
          <Logo className="site-header__logo" />
        </Link>
        <nav className="site-header__nav" aria-label="Κύρια πλοήγηση">
          <a href={onHome ? "#features" : "/#features"}>Χαρακτηριστικά</a>
          <a href={onHome ? "#pricing" : "/#pricing"}>Τιμές</a>
          <Link to="/faq">FAQ</Link>
          <Link to="/ti-einai-to-ortholexo">Τι είναι</Link>
          <Link to="/articles">Άρθρα</Link>
          <a href={onHome ? "#contact" : "/#contact"}>Επικοινωνία</a>
        </nav>
        <div className="site-header__actions">
          <Link to="/articles" className="site-header__articles-mobile">
            Άρθρα
          </Link>
          <a href={marketingAppUrl()} className="btn btn-primary btn-sm">
            Ξεκίνα
          </a>
        </div>
      </div>
    </header>
  );
}
