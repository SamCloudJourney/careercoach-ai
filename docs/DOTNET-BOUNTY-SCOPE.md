# .NET Bug Bounty — Verified Scope Reference

**Verified 2026-12-11** against primary sources. Scope changes; re-check before submitting.

| Source | What it settles | State on 2026-12-11 |
|---|---|---|
| https://www.microsoft.com/en-us/msrc/bounty-dot-net-core | The program terms | Last revised **2026-10-20** |
| `dotnet/core` → `release-notes/releases-index.json` | Which versions are "supported" | 11.0.1 + 10.0.16 released 2026-12-08 |
| `dotnet/core` → `bug-bounty-preview-scopes.md` | In-scope preview features | **Stale** (see below) |
| `dotnet/dotnet` → `src/source-mappings.json`, `src/source-manifest.json` | Which repos and commits make up the product | 22 component repos; exact shipped commits |
| NuGet package `.nuspec` `<repository commit=…>` | Which commit a shipped package was built from | Used for ASP.NET Core 2.3 |

Program page revision history: 2015-10-20 launch · 2016-06-07 RTM/RC program · 2018-10-16 GitHub links ·
2020-11-20 .NET 5 naming · 2021-11-23 preview features added · 2025-07-31 scope + awards expanded ·
2025-12-11 award amounts updated · 2026-04-07 Getting Started updated · **2026-10-20** awards section now
references "Requirements for Complete Vulnerability Reports".

## Awards

$500 – $40,000 USD (more at Microsoft's discretion). Only *Critical* or *Important* pay; Moderate/Low pay $0.
Only the single highest qualifying award is paid per report.

| Impact | Critical (complete / incomplete) | Important (complete / incomplete) |
|---|---|---|
| Remote Code Execution | $40,000 / $4,000 | $30,000 / $3,000 |
| Elevation of Privilege | $40,000 / $4,000 | $30,000 / $3,000 |
| Security Feature Bypass | $30,000 / $3,000 | $10,000 / $1,000 |
| Remote Denial of Service | $20,000 / $2,000 | $10,000 / $1,000 |
| Spoofing / Tampering | $10,000 / $1,000 | $5,000 / $500 |
| Information Disclosure | $10,000 / $1,000 | $5,000 / $500 |
| Insecure documentation or samples | $10,000 / $1,000 | $5,000 / $500 |

Report completeness is a 10x multiplier. Unresolved: MSRC's *Bounty Programs* summary table still says
".NET — up to $15,000"; the program page itself says $40,000 and is the more specific source.

## IN SCOPE — the seven items, and what each maps to on disk

### 1. Current, supported versions of .NET and ASP.NET Core

| Channel | Latest release | SDK | Support | EOL |
|---|---|---|---|---|
| **11.0** (STS) | **11.0.1** (2026-12-08) | 11.0.101 | **active — IN SCOPE** | 2028-11-14 |
| **10.0** (LTS) | **10.0.16** (2026-12-08) | 10.0.405 | **active — IN SCOPE** | 2028-11-14 |
| 9.0 | 9.0.23 | 9.0.321 | EOL 2026-11-10 | out |
| 8.0 | 8.0.34 | 8.0.428 | EOL 2026-11-10 | out |

→ `dotnet-src/_shipped/net-11.0.1/` and `dotnet-src/_shipped/net-10.0.16/`: every component, pinned to the
release tag or to the commit the VMR recorded for that build.

### 2. The latest ASP.NET Core 2.x, running on .NET Framework

The latest is **ASP.NET Core 2.3.15** (on NuGet). `release/2.1` and `release/2.2` no longer exist;
`dotnet/aspnetcore` → `release/2.3` is the only 2.x line.

- **The 2.3.15 source has not been published.** Its packages record that they were built from
  `internal/release/2.3` @ `d5cedfee6208`, a commit that is not on public GitHub. Only some packages were
  rebuilt for 2.3.15 (e.g. Http, Kestrel.Core, Mvc.Core; Http.Abstractions is still 2.3.14), so the
  December change is most likely in those, and its source is not public yet.
- Public `release/2.3` HEAD (`7e79681be2`) contains every *public* 2.3 build commit (2.3.0 – 2.3.14),
  verified by ancestry. Because servicing only rebuilds changed packages, this one tree is the shipped
  source of every public 2.3.x package.
- **2.3 depends on .NET 8-era libraries**: `Microsoft.Extensions.*` 8.0.x, `System.Security.Cryptography.Xml`
  8.0.5, `System.Formats.Asn1` 5.0.0, etc. .NET 8 is EOL, but a bug in that code that is reachable through
  ASP.NET Core 2.3 on .NET Framework is arguably in scope via this item. Each exact version is pinned.
- Third-party dependencies (`Newtonsoft.Json`, Roslyn 2.8, and `Microsoft.IdentityModel.*`, which falls
  under the separate Microsoft Identity bounty) are not covered by this program.

→ `dotnet-src/_shipped/aspnetcore-2.3/`: the full `release/2.3` tree plus 10 sparse checkouts of the
exact dependency commits (runtime 5.0/6.0/8.0.x, aspnetcore 8.0.11, maintenance-packages 5.1.0).
165 packages resolved; full list in `DOTNET-SOURCE-MANIFEST.md`.

### 3. Release candidates for upcoming .NET versions

**None published.** As of 2026-12-11 `dotnet/core` has no `release-notes/12.0`; .NET 12 has no preview or
RC. Daily builds, early betas and previews are explicitly out of scope, so `main` is out of scope until an
RC ships.

### 4. .NET and ASP.NET Core templates, for supported versions

| Templates | Where (inside the pinned trees) |
|---|---|
| ASP.NET Core / Blazor / Web API / gRPC | `aspnetcore/src/ProjectTemplates` |
| console, classlib, MSTest/xUnit/NUnit, item templates | `sdk/template_feed` |
| Template engine | `templating` (10.0) → moved into `sdk` for 11.0 |
| WinForms / WPF | `winforms`, `wpf` repos |

### 5. GitHub Actions in the associated repositories

The `.github/workflows/` directory of each repo (all present in the full clones). Note `aspnetcore` runs
agentic workflows (`*.lock.yml` + `*.md`, e.g. `issue-triage-agent`) alongside ordinary ones.

### 6. Documentation and samples on docs.microsoft.com / learn.microsoft.com/dotnet/

**The content is awardable** ("Insecure documentation or samples", up to $10k). It's the docs *sites* that
are out of scope. learn.microsoft.com publishes from each repo's **`live`** branch; `main` runs a
few commits ahead.

| Repo | Publishes to | Status |
|---|---|---|
| `dotnet/docs` | learn.microsoft.com/dotnet | core |
| `dotnet/dotnet-api-docs` | learn.microsoft.com/dotnet/api | core |
| `dotnet/AspNetCore.Docs` | learn.microsoft.com/aspnet/core | core |
| `dotnet/AspNetCore.Docs.Samples` | samples for the above | core |
| `dotnet/EntityFramework.Docs` | learn.microsoft.com/ef | core |
| `dotnet/docs-desktop` | WinForms / WPF docs | core |
| `dotnet/samples` | .NET samples | core |
| `dotnet/blazor-samples` | Blazor samples | core |
| `dotnet/docs-maui` | learn.microsoft.com/dotnet/maui | **borderline**: under the /dotnet/ path, but MAUI isn't named |
| `dotnet/docs-aspire` | learn.microsoft.com/dotnet/aspire | **borderline**: same reasoning |

→ `dotnet-src/_docs/`

### 7. Preview features listed in `bug-bounty-preview-scopes.md`

**No current preview scope exists.** The file's own text says "Last Updated: 2021-11-15" and still lists
.NET 6 (HTTP/3 in Kestrel) as current and .NET 7 (none) as upcoming. Its only later git change
(2023-04-05) updated links. Ask MSRC before relying on a preview feature.

## OUT OF SCOPE

- Already publicly disclosed or already known to Microsoft.
- **.NET Framework** and ASP.NET on .NET Framework (WebForms, MVC). The one exception is item 2.
- Out-of-support versions: **9.0, 8.0 and earlier** (EOL 2026-11-10).
- Daily builds and early betas: anything not RTM or RC. That covers `main`, and the servicing-branch
  commits past the release tags (see `_inscope/` below).
- User-generated content; bugs needing extensive or unlikely user interaction.
- Bugs that depend on disabling or not using built-in mitigations.
- Low-impact CSRF; server-side information disclosure; subdomain takeover.
- Platform technology not unique to .NET (IIS, OpenSSL).
- Third-party issues with no qualifying impact.
- Training, documentation, samples and community forum **sites**.

Out-of-scope reports may still qualify under the MSRC Standard Award Policy.

## Reporting

Report privately via the MSRC Researcher Portal (https://aka.ms/secure-at). **A GitHub issue does not
qualify** and makes the bug public. Reports must be Critical or Important and must reproduce in an
in-scope product. MSRC's Research Rules of Engagement apply.

## Layout on disk (`dotnet-src/`, gitignored)

```
_shipped/net-11.0.1/        exactly what shipped in .NET 11.0.1    IN scope  <-- research here
_shipped/net-10.0.16/       exactly what shipped in .NET 10.0.16   IN scope  <-- research here
_shipped/aspnetcore-2.3/    ASP.NET Core 2.3 + pinned deps         IN scope (item 2)
_docs/<repo>/               documentation + samples source         IN scope (item 6)
_inscope/<repo>/release-*   servicing branch HEADs                 NOT yet shipped
<repo>/                     full clones, default branch (main)     OUT of scope (daily build)
vmr-dotnet/                 dotnet/dotnet, the unified product tree
```

The servicing branches run *ahead* of the shipped tags (e.g. runtime's 10.0 VMR commit describes as
`v10.0.16-34-g…`). That code hasn't been released. A bug that exists only there is out of scope, and a bug
already *fixed* there is probably known to Microsoft, so check `_inscope/` before you report anything.
Use `main` for history, diffing and patch-gap analysis.

Every repo, commit and pin is listed in `DOTNET-SOURCE-MANIFEST.md`.
