package lab;

import com.auth0.client.auth.AuthAPI;
import com.auth0.client.mgmt.ManagementApi;
import com.auth0.exception.PublicKeyProviderException;
import com.auth0.json.auth.TokenHolder;
import com.auth0.jwk.*;
import com.auth0.jwt.JWT;
import com.auth0.utils.tokens.*;
import com.sun.net.httpserver.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.security.interfaces.RSAPublicKey;
import java.util.*;
import java.util.concurrent.*;

/** Regular web app on the documented pieces: authorizeUrl + exchangeCode + IdTokenVerifier with JwkProvider. */
public class App {
    static final Map<String, Map<String, String>> SESSIONS = new ConcurrentHashMap<>();
    static final SecureRandom RND = new SecureRandom();

    static String rnd() { byte[] b = new byte[24]; RND.nextBytes(b); return Base64.getUrlEncoder().withoutPadding().encodeToString(b); }

    static Map<String, String> query(HttpExchange x) {
        Map<String, String> m = new HashMap<>();
        String q = x.getRequestURI().getRawQuery();
        if (q != null) for (String p : q.split("&")) { String[] kv = p.split("=", 2);
            m.putIfAbsent(URLDecoder.decode(kv[0], StandardCharsets.UTF_8), kv.length > 1 ? URLDecoder.decode(kv[1], StandardCharsets.UTF_8) : ""); }
        return m;
    }

    static Map<String, String> session(HttpExchange x, boolean create) {
        for (String c : x.getRequestHeaders().getOrDefault("Cookie", List.of())) for (String p : c.split(";\\s*"))
            if (p.startsWith("sid=") && SESSIONS.containsKey(p.substring(4))) return SESSIONS.get(p.substring(4));
        if (!create) return Map.of();
        String id = rnd(); Map<String, String> s = new ConcurrentHashMap<>(); SESSIONS.put(id, s);
        x.getResponseHeaders().add("Set-Cookie", "sid=" + id + "; Path=/; HttpOnly; Secure; SameSite=Lax");
        return s;
    }

    static void send(HttpExchange x, int code, String type, String body) throws java.io.IOException {
        byte[] b = body.getBytes(StandardCharsets.UTF_8);
        x.getResponseHeaders().set("Content-Type", type); x.sendResponseHeaders(code, b.length); x.getResponseBody().write(b); x.close();
    }
    static void redirect(HttpExchange x, String to) throws java.io.IOException { x.getResponseHeaders().set("Location", to); x.sendResponseHeaders(302, -1); x.close(); }

    public static void main(String[] a) throws Exception {
        String domain = System.getenv("AUTH0_DOMAIN"), clientId = System.getenv("AUTH0_CLIENT_ID"), base = System.getenv("APP_BASE_URL");
        AuthAPI auth = AuthAPI.newBuilder(domain, clientId, System.getenv("AUTH0_CLIENT_SECRET")).build();
        JwkProvider provider = new JwkProviderBuilder("https://" + domain).build();
        SignatureVerifier sig = SignatureVerifier.forRS256(new PublicKeyProvider() {
            @Override public RSAPublicKey getPublicKeyById(String keyId) throws PublicKeyProviderException {
                try { return (RSAPublicKey) provider.get(keyId).getPublicKey(); }
                catch (JwkException e) { throw new PublicKeyProviderException("Error obtaining public key", e); }
            }
        });
        IdTokenVerifier verifier = IdTokenVerifier.init("https://" + domain + "/", clientId, sig).build();

        HttpServer s = HttpServer.create(new InetSocketAddress("127.0.0.1", 4103), 0);
        s.setExecutor(Executors.newFixedThreadPool(8));
        s.createContext("/", x -> { String sub = session(x, false).get("sub");
            send(x, 200, "text/html", sub == null ? "<a id=login href=/login>Log in</a>" : "<p id=sub>" + sub.replace("<", "&lt;") + "</p><a id=logout href=/logout>Log out</a>"); });
        s.createContext("/api/me", x -> { String sub = session(x, false).get("sub");
            send(x, sub == null ? 401 : 200, "application/json", "{\"sub\":" + (sub == null ? "null" : "\"" + sub + "\"") + "}"); });
        s.createContext("/login", x -> { Map<String, String> ses = session(x, true); String state = rnd(), nonce = rnd(); ses.put("state", state); ses.put("nonce", nonce);
            redirect(x, auth.authorizeUrl(base + "/callback").withScope("openid profile email").withState(state).withParameter("nonce", nonce).build()); });
        s.createContext("/callback", x -> { Map<String, String> q = query(x), ses = session(x, false);
            try {
                if (ses.get("state") == null || !ses.get("state").equals(q.get("state"))) throw new IllegalStateException("state mismatch");
                TokenHolder t = auth.exchangeCode(q.get("code"), base + "/callback").execute().getBody();
                verifier.verify(t.getIdToken(), ses.get("nonce"));
                ses.remove("state"); ses.remove("nonce"); ses.put("sub", String.valueOf(JWT.decode(t.getIdToken()).getSubject()));
                redirect(x, "/");
            } catch (Exception e) { send(x, 401, "text/plain", e.getClass().getName() + ": " + e.getMessage()); } });
        s.createContext("/mgmt", x -> { try {
                String token = auth.requestToken("https://" + domain + "/api/v2/").execute().getBody().getAccessToken();
                ManagementApi mgmt = ManagementApi.builder().domain(domain).token(token).build();
                send(x, 200, "application/json", String.valueOf(mgmt.users().get(query(x).getOrDefault("id", "auth0|alice"))));
            } catch (Exception e) { send(x, 500, "text/plain", e.getClass().getName() + ": " + e.getMessage()); } });
        s.createContext("/logout", x -> { session(x, false); SESSIONS.values().remove(session(x, false)); redirect(x, auth.logoutUrl(base, true).build()); });
        s.start(); System.out.println("java up");
    }
}
