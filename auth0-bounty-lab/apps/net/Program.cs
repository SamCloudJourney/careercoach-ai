using System.Collections.Concurrent;
using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Security.Cryptography;
using Auth0.AuthenticationApi;
using Auth0.AuthenticationApi.Models;
using Auth0.ManagementApi;

// Regular web app on the documented pieces: BuildAuthorizationUrl + GetTokenAsync(AuthorizationCodeTokenRequest),
// which validates the ID token itself. State is checked by the app, as the README requires.
string? env(string n) => Environment.GetEnvironmentVariable(n);
string domain = env("AUTH0_DOMAIN")!, clientId = env("AUTH0_CLIENT_ID")!, secret = env("AUTH0_CLIENT_SECRET")!, baseUrl = env("APP_BASE_URL")!;
var app = WebApplication.CreateBuilder(args).Build();
var auth = new AuthenticationApiClient(new Uri($"https://{domain}"));
var sessions = new ConcurrentDictionary<string, ConcurrentDictionary<string, string>>();
string Rnd() => Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
ConcurrentDictionary<string, string>? Session(HttpContext c) => c.Request.Cookies["sid"] is { } id && sessions.TryGetValue(id, out var s) ? s : null;

app.MapGet("/", (HttpContext c) => Results.Content(Session(c)?.GetValueOrDefault("sub") is { } sub
    ? $"<p id=sub>{WebUtility.HtmlEncode(sub)}</p><a id=logout href=/logout>Log out</a>" : "<a id=login href=/login>Log in</a>", "text/html"));
app.MapGet("/api/me", (HttpContext c) => Session(c)?.GetValueOrDefault("sub") is { } sub ? Results.Json(new { sub }) : Results.Json(new { sub = (string?)null }, statusCode: 401));
app.MapGet("/login", (HttpContext c) =>
{
    string id = Rnd(), state = Rnd(), nonce = Rnd();
    sessions[id] = new() { ["state"] = state, ["nonce"] = nonce };
    c.Response.Cookies.Append("sid", id, new() { HttpOnly = true, Secure = true, SameSite = SameSiteMode.Lax });
    return Results.Redirect(auth.BuildAuthorizationUrl().WithResponseType(AuthorizationResponseType.Code).WithClient(clientId)
        .WithRedirectUrl($"{baseUrl}/callback").WithScope("openid profile email").WithState(state).WithNonce(nonce).Build().ToString());
});
app.MapGet("/callback", async (HttpContext c, string? code, string? state) =>
{
    try
    {
        var s = Session(c);
        if (s is null || !s.TryRemove("state", out var expected) || expected != state || code is null) throw new InvalidOperationException("state mismatch");
        s.TryRemove("nonce", out var nonce);
        var t = await auth.GetTokenAsync(new AuthorizationCodeTokenRequest { ClientId = clientId, ClientSecret = secret, Code = code, RedirectUri = $"{baseUrl}/callback", Nonce = nonce });
        s["sub"] = new JwtSecurityTokenHandler().ReadJwtToken(t.IdToken).Subject ?? "(null)";
        return Results.Redirect("/");
    }
    catch (Exception e) { return Results.Text($"{e.GetType().FullName}: {e.Message}", statusCode: 401); }
});
app.MapGet("/logout", (HttpContext c) =>
{
    if (c.Request.Cookies["sid"] is { } id) sessions.TryRemove(id, out _);
    return Results.Redirect(auth.BuildLogoutUrl().WithReturnUrl(baseUrl).Build().ToString());
});
app.MapGet("/mgmt", async (string? id) =>
{
    using var client = new ManagementClient(new ManagementClientOptions { Domain = domain, TokenProvider = new ClientCredentialsTokenProvider(domain: domain, clientId: clientId, clientSecret: secret) });
    return Results.Json(await client.Users.GetAsync(id ?? "auth0|alice", new GetUserRequestParameters()));
});
app.Run("http://127.0.0.1:4104");
