import { useEffect, useState } from 'react';
import Home from './pages/Home.jsx';
import Vote from './pages/Vote.jsx';

// Hash routing (#/ and #/vote) so refreshes work on Vercel with no rewrite rules.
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

  return route === '/vote' ? <Vote onHome={() => go('/')} /> : <Home onStart={() => go('/vote')} />;
}
