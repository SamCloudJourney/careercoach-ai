# .NET Bounty — Target Vulnerabilities

**What we hunt:** the four top rows of the .NET award table — **RCE, EoP, SFB, Remote DoS**.
**The gate:** a finding pays only at MSRC severity **Critical** or **Important**. Moderate and Low pay **$0**.

Written 2026-12-11. MSRC rules below are paraphrased from the sources listed at the end; check them before
submitting. Paths are relative to `dotnet-src/_shipped/net-11.0.1/` (same layout in `net-10.0.16/`).

## The award table (our four rows)

| Impact | Critical — complete / incomplete | Important — complete / incomplete | Moderate / Low |
|---|---|---|---|
| **Remote Code Execution** | **$40,000** / $4,000 | **$30,000** / $3,000 | $0 |
| **Elevation of Privilege** | **$40,000** / $4,000 | **$30,000** / $3,000 | $0 |
| **Security Feature Bypass** | **$30,000** / $3,000 | **$10,000** / $1,000 | $0 |
| **Remote Denial of Service** | **$20,000** / $2,000 | **$10,000** / $1,000 | $0 |

An incomplete report is worth one tenth, so the complete-report rules below matter as much as the bug.
The table's other rows (Spoofing/Tampering, Information Disclosure, insecure docs; max $10k) are not
targets in this plan.

## Which severity rules apply — read this first

**No MSRC page says which severity classification the .NET program uses.** The program page requires
"Critical or Important" but links no bug bar, and neither the general bounty guidelines nor the Windows
servicing criteria mention .NET. The closest published rules are MSRC's **SDL bug bar** (the "Microsoft
Vulnerability Severity Classification for Windows", https://www.microsoft.com/en-us/msrc/sdlbugbar). This
plan uses it as the working rule.

Two places where the .NET table goes beyond that bar:
- It pays **Critical SFB** ($30k). The SDL bar only defines SFB at Important.
- It pays **Critical Remote DoS** ($20k). The SDL bar defines no Critical DoS.

So for those two, Critical is at MSRC's discretion. Plan on Important and treat Critical as upside. MSRC's
severity decision is final, apart from one re-review you can request within 30 days.

## The rules that decide the tier

These decide most cases, across all four categories:

| Factor | Pushes toward Critical/Important | Pushes toward Moderate/Low ($0) |
|---|---|---|
| Attacker | Remote and **anonymous** | Authenticated, local, or needs admin |
| Configuration | **Default** (what `dotnet new` templates and documented defaults produce) | Non-default or "specific scenario"; needs a mitigation disabled |
| User interaction | None, or non-extensive (clicking a link, opening a file with no warning) | Extensive (typing a URL by hand, clicking through warning dialogs) |
| Persistence (DoS) | Persists until restart, or amplified | Temporary with no amplification; needs connections held open |
| Admin | — | Admin to anything is **not** a security boundary, so it's out by definition |
| Chaining | A low bug plus by-design behaviour that reaches a higher class is rated at the higher class | — |

On the SDL bar, "server" means software that waits for and answers requests from other computers.
For .NET that's **ASP.NET Core on Kestrel, HttpSys or IIS**, plus SignalR and Blazor Server. "Client"
means the SDK and CLI, NuGet, MSBuild, desktop apps, and any code consuming hostile input (HttpClient
talking to a hostile server, parsing an untrusted file).

**A framework bug, not an app bug.** The flaw has to be in .NET or ASP.NET Core code behaving insecurely
when used as documented. If a developer wrote insecure code or opted into an insecure setting, the
program's "disables or doesn't use built-in mitigations" exclusion applies.

---

## 1. Remote Code Execution: $30k–$40k

The SDL bar files code execution under EoP. The .NET table pays it as its own row.

**Critical**
- Server: a remote, **anonymous** attacker runs arbitrary code, gets an arbitrary file-system write, or
  triggers exploitable memory corruption in code that can be called remotely and anonymously.
- Client: remote code execution or file-system write **without extensive user action**, or exploitable
  memory corruption in remotely callable code without extensive user action.

**Important**
- Server: the same, but the attacker must be **authenticated**.
- Client: code execution that needs **extensive** user action.
- User interaction can't drop this class below Important.

**What we hunt**

| Surface | Where | Looking for |
|---|---|---|
| Kestrel HTTP/1.1 parser | `aspnetcore/src/Servers/Kestrel/Core/src/Internal/Http` | Memory corruption in `unsafe`/span code on the pre-auth request path |
| HTTP/2 framing and HPACK | `.../Internal/Http2`, `aspnetcore/src/Shared/runtime/Http2/Hpack` | Out-of-bounds read/write from attacker-controlled lengths and indexes |
| HTTP/3 and QPACK | `.../Internal/Http3`, `aspnetcore/src/Shared/runtime/Http3/QPack`, `runtime/src/libraries/System.Net.Quic` | Same, over QUIC |
| HttpSys / IIS native interop | `aspnetcore/src/Servers/HttpSys`, `aspnetcore/src/Servers/IIS` | Native boundary bugs, buffer handling |
| Upload and form handling | `aspnetcore/src/Http/WebUtilities` | Arbitrary file write via multipart / file names |
| Serializers in default use | `runtime/src/libraries/System.Text.Json`, `runtime/src/libraries/System.Private.Xml` | Getting past the polymorphism allowlist (`[JsonDerivedType]`) or known-types restrictions to instantiate arbitrary types |
| SignalR and Blazor Server argument binding | `aspnetcore/src/SignalR`, `aspnetcore/src/Components` | Invoking unintended .NET code or types from the client |
| NuGet package extraction | `NuGet.Client/src/NuGet.Core/NuGet.Packaging` | Path traversal, so that `restore` writes outside the package folder (client file write) |
| Archive APIs | `runtime/src/libraries/System.Formats.Tar`, `runtime/src/libraries/System.IO.Compression` | Documented "extract" APIs writing outside the target directory |
| Parsers for untrusted data | `runtime/src/libraries/System.Formats.Asn1`, `.../System.Security.Cryptography` (X509), `.../System.Formats.Cbor`, `runtime/src/native/libs` | Memory corruption from crafted certificates or encodings |
| HttpClient vs a hostile server | `runtime/src/libraries/System.Net.Http` | Client-side memory corruption or file write just from connecting |

**Won't count**
- Building or running an untrusted project, MSBuild file or template package. That is running code by
  design. (Our working assumption; MSRC doesn't spell it out for .NET.)
- `BinaryFormatter`. It's obsolete in 11.0 (`SYSLIB0011`), so using it means not using built-in mitigations.
- Third-party code: Newtonsoft.Json, zlib-ng, brotli, OpenSSL (OpenSSL is excluded by name).
- Anything that needs admin.

---

## 2. Elevation of Privilege: $30k–$40k

**Critical**
- Server: a remote, **anonymous** attacker gets elevated control (in the bar's examples: code execution or
  arbitrary file write).
- Client: remote elevation without extensive user action.
- An authentication bypass that lets an anonymous attacker act as any chosen user (e.g. admin) is the
  strongest elevation short of code execution. Whether it rates Critical or Important is up to MSRC.

**Important**
- Server: a remote **authenticated** user elevates, e.g. an ordinary user gets an admin role.
- Client/local: a **low-privileged local user** becomes another user, an admin, or SYSTEM.

**What we hunt**

| Surface | Where | Looking for |
|---|---|---|
| Authorization | `aspnetcore/src/Security/Authorization`, `aspnetcore/src/Mvc` (endpoint metadata and routing) | `[Authorize]` / policy evaluation skipped for some route, verb or path form |
| Cookie authentication | `aspnetcore/src/Security/Authentication` (Cookies) | Forged, replayed or confused auth tickets |
| Data Protection | `aspnetcore/src/DataProtection` | Forging protected payloads (auth cookies, antiforgery tokens, Identity tokens) |
| OIDC / OAuth / JwtBearer handlers | `aspnetcore/src/Security/Authentication` | State, nonce or correlation validation flaws leading to account takeover |
| Negotiate / Windows auth | `aspnetcore/src/Security/Authentication` (Negotiate), `aspnetcore/src/Servers/HttpSys` | Identity confusion across connections or requests |
| ASP.NET Core Identity | `aspnetcore/src/Identity` | 2FA, lockout, password-reset token or security-stamp bypass |
| Blazor Server | `aspnetcore/src/Components` | Calling non-`[JSInvokable]` methods; crossing circuit or user isolation |
| SignalR | `aspnetcore/src/SignalR` | Hub-method authorization bypass; group or user message isolation |
| Local: build and diagnostics IPC | `msbuild` (node reuse pipes), `runtime` diagnostics IPC, `diagnostics` | Another local user hijacking a build node or diagnostics channel |
| Local: files and permissions | `sdk/src/Cli`, `NuGet.Client` (caches/scratch), `aspnetcore/src/DataProtection` (key storage) | World-writable or predictable paths on Linux/macOS; weak key-file permissions |

**Won't count**
- Admin to anything.
- Windows Server Containers (not a boundary).
- A developer's own misconfigured authorization.
- `Microsoft.IdentityModel.*` token validation. That belongs to the separate Microsoft Identity bounty.

---

## 3. Security Feature Bypass: $10k Important, up to $30k Critical

**The bar:** breaking or bypassing **any security feature** is Important, for both server and client.
The SDL bar defines no Critical SFB, but the .NET table pays one, so Critical is MSRC's call. Expect it to
take an anonymous, default-config bypass with wide impact.

**What counts as a ".NET security feature"** is our working list. MSRC publishes none for .NET (the
Windows list is BitLocker, Secure Boot and so on, which don't apply). A feature qualifies when its stated
purpose is security:

| Feature | Where | Bypass looks like |
|---|---|---|
| Antiforgery | `aspnetcore/src/Antiforgery` | Token validation skipped or forgeable, i.e. CSRF on protected endpoints |
| CORS | `aspnetcore/src/Middleware/CORS` | Policy enforced wrongly for some origin, method or preflight form |
| HTTPS redirection / HSTS | `aspnetcore/src/Middleware/HttpsPolicy` | Downgrade that the feature should prevent |
| Forwarded headers / host filtering | `aspnetcore/src/Middleware/HttpOverrides` | Spoofing client IP or scheme past `KnownProxies`/`KnownNetworks` |
| Output encoding (Razor / Blazor) | `aspnetcore/src/Mvc`, `aspnetcore/src/Components` | Default HTML encoding bypassed, i.e. script injection into apps that did nothing wrong (MSRC may file this as spoofing instead) |
| Static files and path normalization | `aspnetcore/src/Middleware/StaticFiles`, `runtime/src/libraries/Microsoft.Extensions.FileProviders.Physical` | Encoded or odd path forms reaching files or endpoints that authorization should block |
| HTTP request smuggling | `aspnetcore/src/Servers/Kestrel/Core/src/Internal/Http` | Kestrel parsing a request differently from a front end, slipping past its security controls |
| TLS certificate validation | `runtime/src/libraries/System.Net.Security`, `.../System.Security.Cryptography` (X509 chains) | Hostname, chain or revocation checks bypassed by default |
| XML safe defaults | `runtime/src/libraries/System.Private.Xml`, `.../System.Security.Cryptography.Xml` | DTD/XXE protections or XML signature validation bypassed |
| JSON polymorphism allowlist | `runtime/src/libraries/System.Text.Json` | Types outside `[JsonDerivedType]` accepted |
| NuGet signatures and source mapping | `NuGet.Client/src/NuGet.Core` | Signature or hash verification, lock files or package-source mapping bypassed, enabling dependency confusion |
| Data Protection authenticated encryption | `aspnetcore/src/DataProtection` | Integrity check bypassed (padding or MAC oracle) |

**Won't count**
- A feature the developer turned off or misconfigured.
- Defence-in-depth measures that create no risk on their own.
- Third-party token libraries.

---

## 4. Remote Denial of Service: $10k Important, up to $20k Critical

It has to be **remote**. The table row says so, and local DoS doesn't pay.

**Important** (server, from the SDL bar):
- **Anonymous persistent** DoS with a small number of packets, e.g. one malicious request crashes the
  service.
- **Anonymous temporary** DoS **with amplification**: small input, large or long-lasting outage.
- **Authenticated persistent** DoS against a high-value asset.
- The bar also requires it to be easy to exploit.

**Drops to Moderate ($0):**
- The outage only lasts while you hold connections open (slowloris-style).
- Anonymous temporary DoS with no amplification on a default install.
- Authenticated temporary DoS, even with amplification.
- Client: a crash that needs a reboot is Moderate. One that needs an app restart is Low.

**Critical:** not defined by the SDL bar, but paid by the .NET table, so it's MSRC's call. The best case
is single-request, anonymous, default config, and keeps the service down until restart.

**What we hunt** (default Kestrel / ASP.NET Core, anonymous, pre-auth where possible):

| Class | Where | Looking for |
|---|---|---|
| Process-killing bugs | anywhere on the request path | Stack overflow (can't be caught in .NET), unhandled exceptions on thread-pool threads, `FailFast` paths, attacker-sized allocations leading to OOM |
| HTTP/2 and HTTP/3 floods | `.../Internal/Http2`, `.../Internal/Http3` | Rapid-reset, CONTINUATION, SETTINGS/PING/WINDOW_UPDATE floods; HPACK/QPACK table bombs |
| Body and form parsing | `aspnetcore/src/Http/WebUtilities` | Multipart or form readers with superlinear CPU or memory use |
| Request decompression | `aspnetcore/src/Middleware/RequestDecompression` | Decompression bombs getting past size limits |
| JSON | `runtime/src/libraries/System.Text.Json` | Depth or size limits bypassed; quadratic paths |
| Regex in framework code | `runtime/src/libraries/System.Text.RegularExpressions`, routing constraints in `aspnetcore` | Catastrophic backtracking on attacker input in framework-owned patterns |
| XML | `runtime/src/libraries/System.Private.Xml` | Entity expansion or quadratic paths despite the defaults |
| TLS and client certificates | `runtime/src/libraries/System.Net.Security`, `.../System.Formats.Asn1` | Crafted handshakes or client certificates (parsed pre-auth with mTLS) causing CPU blowups or crashes |
| Real-time connections | `aspnetcore/src/SignalR`, `aspnetcore/src/Middleware/WebSockets`, `aspnetcore/src/Components` | Frame or message handling, per-circuit memory, render-batch amplification |
| Caching | `aspnetcore/src/Middleware/OutputCaching`, `.../ResponseCaching` | Cache stampede or memory growth driven by attacker-chosen keys |

**Won't count**
- Volumetric flooding.
- Anything that needs limits raised above the defaults.
- Local-only crashes.
- IIS itself (excluded by name, as platform tech not unique to .NET).

---

## Checklist before submitting anything

1. **Category:** RCE, EoP, SFB or Remote DoS? Which tier, under the rules above? It has to land at
   Important or Critical.
2. **Version:** it reproduces on a shipped release: **.NET 11.0.1** (SDK 11.0.101), **.NET 10.0.16**
   (SDK 10.0.405), or **ASP.NET Core 2.3.15** on .NET Framework. Test against official binaries; read code
   in `_shipped/`.
3. **Not already fixed:** check `_inscope/` and `main`. If a fix is already committed, Microsoft knows.
4. **Default config:** it works with template or documented defaults and doesn't depend on a disabled
   mitigation.
5. **Attacker:** anonymous remote, authenticated remote, or local? Write down exactly what's needed.
6. **User interaction:** none, non-extensive, or extensive?
7. **Not excluded:** not .NET Framework (except ASP.NET Core 2.3), not an EOL version (8.0, 9.0), not a
   daily build or preview, not third-party, not IIS/OpenSSL, not admin-only, not publicly known.
8. **Rules of engagement:** tested only on our own machines. Never against anyone else's systems.
9. **Complete report:** everything in the next section, entered in the portal fields themselves.
10. **Private submission only:** https://aka.ms/secure-at. Never a GitHub issue.

## What makes a report "complete" (10x the payout)

From MSRC's *Requirements for Complete Vulnerability Reports* (applies to submissions on or after
2026-10-20). Missing any item makes the report incomplete. Information sent after submission, even if MSRC
asks for it, doesn't change that.

1. Every additional requirement for the product area (below).
2. Steps to reproduce, starting from a well-known state.
3. A reliable, minimised proof of concept that works with little or no system modification.
4. Vulnerability type.
5. Detailed, correct analysis, including root cause.
6. Affected environment and platform, with type and version.
7. Exploitability and attack conditions: who the attacker is, their starting privileges, prerequisites,
   and the triggering action.
8. Impact: which data, system or boundary is affected, and whether it's confidentiality, integrity or
   availability.
9. Affected component.

**Product-area extras.** MSRC doesn't say which area .NET falls under, so meet both:
- *Microsoft-owned open source:* the repository URL, and a PoC run against a running instance.
- *Endpoint & on-prem:* for DoS and memory corruption, a crash dump (`.dump /mpwdF`) or a TTD trace, the
  call stack, and the PoC source or script.

Put the narrative in the portal fields, not only in an attachment; MSRC suggests about 5,000 characters.

## Questions to put to MSRC before relying on a tier

1. Which severity classification applies to the .NET program? Is it the SDL bug bar?
2. What makes an SFB or a Remote DoS **Critical**, given the SDL bar defines neither?
3. Is .NET "Microsoft-owned open source" or "Endpoint & on-prem" for the complete-report extras?
4. Are the .NET 8-era `Microsoft.Extensions.*` libraries that ASP.NET Core 2.3 depends on in scope
   through 2.3, even though .NET 8 is EOL?

## Sources (fetched 2026-12-11)

- .NET program terms and award table: https://www.microsoft.com/en-us/msrc/bounty-dot-net-core (revised 2026-10-20)
- Severity tiers: https://www.microsoft.com/en-us/msrc/sdlbugbar
- Complete reports: https://www.microsoft.com/en-us/msrc/requirements-for-complete-vulnerability-reports
- General terms and re-review: https://www.microsoft.com/en-us/msrc/bounty-guidelines
- Security boundaries vs defence-in-depth: https://www.microsoft.com/en-us/msrc/windows-security-servicing-criteria
