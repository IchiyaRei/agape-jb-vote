import { useEffect, useState } from 'react';
import Home from './pages/Home.jsx';
import Vote from './pages/Vote.jsx';
import Dashboard from './pages/Dashboard.jsx';

// Hash routing (#/, #/vote, #/dashboard) so refreshes work on Vercel with no rewrite rules.
// The dashboard isn't linked anywhere for participants; organisers open /#/dashboard.
function currentRoute() {
  return window.location.hash.replace(/^#/, '') || '/';
}

export default function App() {
  const [route, setRoute] = useState(currentRoute);

  useEffect(() => {
    const onHash = () => {
      setRoute(currentRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (path) => {
    window.location.hash = path;
  };

  if (route === '/vote') return <Vote onHome={() => go('/')} />;
  if (route === '/dashboard') return <Dashboard onHome={() => go('/')} />;
  return <Home onStart={() => go('/vote')} />;
}
