import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Navbar from './components/Navbar.jsx';
import Home from './pages/Home.jsx';
import HotelDetail from './pages/HotelDetail.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import MyBookings from './pages/MyBookings.jsx';
import Profile from './pages/Profile.jsx';
import OwnerDashboard from './pages/OwnerDashboard.jsx';
import OwnerHotelForm from './pages/OwnerHotelForm.jsx';
import OwnerRooms from './pages/OwnerRooms.jsx';
import OwnerBookings from './pages/OwnerBookings.jsx';

function Protected({ children, role }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <div className="app">
      <Navbar />
      <main className="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/hotels/:id" element={<HotelDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/my-bookings" element={<Protected><MyBookings /></Protected>} />
          <Route path="/profile" element={<Protected><Profile /></Protected>} />
          <Route path="/owner" element={<Protected role="owner"><OwnerDashboard /></Protected>} />
          <Route path="/owner/hotel/new" element={<Protected role="owner"><OwnerHotelForm /></Protected>} />
          <Route path="/owner/hotel/:id/edit" element={<Protected role="owner"><OwnerHotelForm /></Protected>} />
          <Route path="/owner/hotel/:id/rooms" element={<Protected role="owner"><OwnerRooms /></Protected>} />
          <Route path="/owner/bookings" element={<Protected role="owner"><OwnerBookings /></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="footer">
        <span>RoomNear · Book direct, no agents 🎉</span>
      </footer>
    </div>
  );
}
