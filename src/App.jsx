import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import Auth from './pages/Auth';
import ProfileSetup from './pages/ProfileSetup';
import Dashboard from './pages/Dashboard';
import Calendar from './pages/Calendar';
import Platform from './pages/Platform';
import Navbar from './components/Navbar';
import { useAuth } from './context/AuthContext';
import { signOut } from 'firebase/auth';
import { auth } from './lib/firebase';

function EditProfilePage() {
  const navigate = useNavigate();
  return (
    <ProfileSetup
      isEditMode
      onComplete={() => navigate('/')}
      onCancel={() => navigate('/')}
    />
  );
}

function App() {
  const { user, handles, loading, exitDemoMode } = useAuth();
  
  // A temporary state if the user finishes profile setup but it hasn't synced from Firestore yet
  const [localProfileComplete, setLocalProfileComplete] = useState(false);

  const handleLogout = async () => {
    try {
      if (user?.isDemo) {
        exitDemoMode();
        setLocalProfileComplete(false);
        return;
      }
      await signOut(auth);
      setLocalProfileComplete(false);
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const handleProfileComplete = () => {
    setLocalProfileComplete(true);
  };

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', color: 'var(--text-muted)' }}>Loading...</div>;
  }

  if (!user) {
    return <Auth />;
  }

  const profileComplete = handles !== null || localProfileComplete;

  if (!profileComplete) {
    return <ProfileSetup onComplete={handleProfileComplete} />;
  }

  return (
    <Router>
      <div className="app-container">
        <Navbar onLogout={handleLogout} />
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/platform/:platformName" element={<Platform />} />
          <Route path="/profile" element={<EditProfilePage />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
