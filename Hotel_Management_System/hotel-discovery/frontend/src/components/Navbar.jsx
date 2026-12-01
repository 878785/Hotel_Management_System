import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();

  const close = () => setOpen(false);
  const doLogout = () => { logout(); close(); nav('/'); };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand" onClick={close}>
          <span className="brand-icon">🏨</span> RoomNear
        </Link>
        <button className="hamburger" aria-label="Menu" onClick={() => setOpen(!open)}>
          {open ? '✕' : '☰'}
        </button>
        <nav className={`nav-links ${open ? 'open' : ''}`}>
          <NavLink to="/" end onClick={close}>Search</NavLink>
          {user && <NavLink to="/my-bookings" onClick={close}>My Bookings</NavLink>}
          {user?.role === 'owner' && (
            <>
              <NavLink to="/owner" onClick={close}>My Hotels</NavLink>
              <NavLink to="/owner/bookings" onClick={close}>Booking Requests</NavLink>
            </>
          )}
          {user ? (
            <>
              <NavLink to="/profile" onClick={close} className="nav-user">
                👤 {user.name.split(' ')[0]}
              </NavLink>
              <button className="btn btn-ghost btn-sm" onClick={doLogout}>Logout</button>
            </>
          ) : (
            <>
              <NavLink to="/login" onClick={close}>Login</NavLink>
              <NavLink to="/register" onClick={close} className="btn btn-primary btn-sm nav-cta">
                Sign Up
              </NavLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
