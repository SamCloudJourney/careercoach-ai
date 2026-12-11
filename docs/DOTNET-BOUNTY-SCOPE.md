# .NET Bug Bounty — Verified Scope Reference

Compiled 2026-12-11 from primary sources. **Verify before submitting** — scope changes.

Sources:
- Program page: https://www.microsoft.com/en-us/msrc/bounty-dot-net-core (last revised 2026-10-20)
- Support/EOL data: `dotnet/core` → `release-notes/releases-index.json`
- Preview-feature scope: https://github.com/dotnet/core/blob/main/bug-bounty-preview-scopes.md
- Component repo list: `dotnet/dotnet` → `src/source-mappings.json` (the .NET VMR)

## Awards

$500 – $40,000 USD. Paid on *Critical* or *Important* severity only; Moderate/Low pay $0.

| Impact | Critical (complete / incomplete) | Important (complete / incomplete) |
|---|---|---|
| Remote Code Execution | $40,000 / $4,000 | $30,000 / $3,000 |
| Elevation of Privilege | $40,000 / $4,000 | $30,000 / $3,000 |
| Security Feature Bypass | $30,000 / $3,000 | $10,000 / $1,000 |
| Remote Denial of Service | $20,000 / $2,000 | $10,000 / $1,000 |
| Spoofing / Tampering | $10,000 / $1,000 | $5,000 / $500 |
| Information Disclosure | $10,000 / $1,000 | $5,000 / $500 |
| Insecure docs or samples | $10,000 / $1,000 | $5,000 / $500 |

Note: the MSRC *Bounty Programs* summary table still shows ".NET — up to $15,000", contradicting
the $40,000 on the program page itself. The program page is the more specific, more recently
revised source. Treat the discrepancy as unresolved.

## IN SCOPE

1. **Current, supported versions of .NET and ASP.NET Core.**
2. **Latest ASP.NET Core 2.x running on .NET Framework** — the only .NET Framework-hosted item in scope.
3. **Release candidates** for upcoming .NET versions.
4. **.NET and ASP.NET Core templates**, for currently supported versions.
5. **GitHub Actions** in the associated .NET / ASP.NET Core repositories (i.e. each repo's `.github/workflows`).
6. **Documentation and samples** on `learn.microsoft.com/dotnet/` for supported versions.
7. **Preview features** listed in `bug-bounty-preview-scopes.md`.

### What "supported" means as of 2026-12-11

| Channel | Latest release | SDK | Status | EOL |
|---|---|---|---|---|
| **11.0** | 11.0.1 (2026-12-08) | 11.0.101 | **active — IN SCOPE** | 2028-11-14 |
| **10.0 (LTS)** | 10.0.16 (2026-12-08) | 10.0.405 | **active — IN SCOPE** | 2028-11-14 |
| 9.0 | 9.0.23 | 9.0.321 | EOL | 2026-11-10 |
| 8.0 | 8.0.34 | 8.0.428 | EOL | 2026-11-10 |
| ≤ 7.0 | — | — | EOL | — |

**.NET 8 and 9 both went EOL on 2026-11-10.** Only **10.0** and **11.0** are in scope, plus the
next version's RC. Research against `release/10.0` / `release/11.0` branches and `main`, not .NET 8/9.

Target branches: `release/11.0`, `release/10.0`, `main` (upcoming RC).

**For item 2 (ASP.NET Core 2.x on .NET Framework): the branch is `aspnetcore` → `release/2.3`.**
This was verified against the clone, not assumed. `release/2.1` and `release/2.2` no longer exist
as branches in `dotnet/aspnetcore`; `release/2.3` is the only surviving 2.x branch and it is
actively maintained — branded **2.3.15** (2026-11-11), with commits as recent as 2026-12-11.
Recent commits on it are security-relevant, e.g. "Add switch to allow accepting literal # in
request targets" and "Make FileBufferingReadStream lazily rent buffer". This is a narrow,
low-traffic, in-scope surface that few researchers look at.

### Preview features caveat

`bug-bounty-preview-scopes.md` was **last updated 2021-11-15** and still lists .NET 6 (HTTP/3 in
Kestrel) and .NET 7 (none). It is stale and gives no current preview scope. Do not rely on it;
ask MSRC if a preview feature matters to your report.

## OUT OF SCOPE

- Already publicly disclosed or already known to Microsoft.
- **.NET Framework**, and ASP.NET on .NET Framework (WebForms, MVC) — except item 2 above.
- Out-of-support .NET / .NET Core versions (so: 9.0, 8.0 and earlier, as of 2026-11-10).
- Daily builds, early betas — anything not RTM or RC.
- User-generated content.
- Vulnerabilities requiring extensive or unlikely user interaction.
- Bugs that depend on disabling or not using built-in mitigations.
- Low-impact CSRF.
- Server-side information disclosure.
- Platform technologies not unique to .NET (e.g. IIS, OpenSSL).
- Subdomain takeover.
- Third-party issues with no qualifying impact on the service.
- Training, documentation, samples and community forum **sites**.

Out-of-scope reports may still qualify under the MSRC Standard Award Policy.

## Reporting

Submit privately via the MSRC Researcher Portal: https://aka.ms/secure-at
**GitHub issues do not qualify for the bounty** — a public issue burns the report.
Reports must be *Critical* or *Important* and reproduce in an in-scope product.
Report completeness changes the award by ~10x; see MSRC's "Requirements for Complete
Vulnerability Reports".

## Component repositories (from the VMR source mappings)

The program page names no individual repos — it links only to github.com/dotnet. The 22 repos
below are what actually compose the shipping .NET product, per `dotnet/dotnet`'s
`src/source-mappings.json`:

arcade · aspnetcore · cecil · command-line-api · deployment-tools · diagnostics · efcore ·
fsharp · msbuild · NuGet.Client · roslyn · runtime · scenario-tests · sdk · source-build-assets ·
sourcelink · symreader · vstest · xdt · winforms · wpf · windowsdesktop

Also cloned (templates, shipped libraries, release metadata): `templating`, `extensions`,
`razor`, `core`, plus `vmr-dotnet` (`dotnet/dotnet`, the Virtual Monolithic Repository — the
unified tree Microsoft actually builds the product from; useful for seeing exactly which commit
of each component shipped in a given release).

## Layout on disk

```
dotnet-src/_shipped/net-11.0.1/    pinned to exactly what shipped in .NET 11.0.1   = IN scope  <-- read this
dotnet-src/_shipped/net-10.0.16/   pinned to exactly what shipped in .NET 10.0.16  = IN scope  <-- read this
dotnet-src/_inscope/<repo>/release-11-0, release-10-0   servicing branch HEADs      = NOT yet shipped
dotnet-src/_inscope/aspnetcore/release-2-3              ASP.NET Core 2.3 (item 2)   = IN scope
dotnet-src/<repo>/                 full clone, main checked out                    = OUT of scope
dotnet-src/vmr-dotnet/             dotnet/dotnet unified product tree (VMR)
```

**Reproduce against `_shipped/`.** The pins come from release tags (`v11.0.1`, `v10.0.16`) where a
repo has them, and otherwise from the VMR's `src/source-manifest.json`, which records the exact commit
of every component that went into a build.

Verified while pinning: the servicing branches run *ahead* of the shipped tags — e.g. runtime's
VMR-recorded commit for 10.0.1xx describes as `v10.0.16-34-g…`, and aspnetcore's for 11.0.1xx as
`v11.0.1-15-g…`. Those extra commits have not been released. A bug present only there is an
unreleased build, and a bug *fixed* there may already be known to Microsoft — check before you report.

`main` checkouts are for history, diffing and patch-gap analysis only.

See `DOTNET-SOURCE-MANIFEST.md` for every pinned commit.
