import { createRoot } from 'react-dom/client';
import { Auth0Provider, useAuth0 } from 'react-native-auth0';

function Home() {
  const { user, error, isLoading, authorize, clearSession } = useAuth0();
  window.lab = { user, error: error && String(error.message || error), isLoading };
  if (isLoading) return <p>loading</p>;
  return <main>{user ? <p id="sub">{user.sub}</p> : <button id="login" onClick={() => authorize({ scope: 'openid profile email' })}>Log in</button>}
    {error ? <pre id="error">{String(error.message || error)}</pre> : null}
    {user ? <button id="logout" onClick={() => clearSession()}>Log out</button> : null}</main>;
}
createRoot(document.getElementById('root')).render(<Auth0Provider domain="tenant-a.test" clientId="lab-rnweb"><Home /></Auth0Provider>);
