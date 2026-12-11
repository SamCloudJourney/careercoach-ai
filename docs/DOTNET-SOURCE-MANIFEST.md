# .NET Bounty Source — Download Manifest

Generated 2026-12-11 12:28 UTC. Location: `/home/user/careercoach-ai/dotnet-src/` (gitignored).
Total on disk: **28G**

## Directory layout

```
dotnet-src/<repo>/                 full clone, default branch (main) = OUT of scope (daily build)
dotnet-src/_shipped/net-11.0.1/    pinned to exactly what shipped in .NET 11.0.1   <-- READ THIS
dotnet-src/_shipped/net-10.0.16/   pinned to exactly what shipped in .NET 10.0.16  <-- READ THIS
dotnet-src/_inscope/<repo>/        servicing branch HEADs (ahead of release; NOT yet shipped)
dotnet-src/vmr-dotnet/             dotnet/dotnet, the unified product tree (VMR)
```

Research under `_shipped/`. `_inscope/` branch HEADs contain fixes that have not been released
yet, and `main` is next-version dev — both are out-of-scope daily builds.

## Full clones

| repo | size | default @ HEAD | commits | tags |
|---|---|---|---|---|
| `NuGet.Client` | 182M | `dev` @ `f39589b5c` | 9244 | 1201 |
| `arcade` | 108M | `main` @ `e0bc941cc` | 9128 | 15 |
| `aspnetcore` | 708M | `main` @ `fa1926d1d0` | 58392 | 369 |
| `cecil` | 81M | `main` @ `db63282` | 1705 | 16 |
| `command-line-api` | 13M | `main` @ `c5dd1a1b` | 2495 | 48 |
| `core` | 188M | `main` @ `3e3ae8f9` | 4893 | 346 |
| `deployment-tools` | 12M | `main` @ `9353363` | 518 | 12 |
| `diagnostics` | 257M | `main` @ `ab68e4c9` | 4633 | 59 |
| `efcore` | 390M | `main` @ `38370a94aa` | 19413 | 351 |
| `emsdk` | 9.0M | `main` @ `878a008e` | 2477 | 11 |
| `extensions` | 167M | `main` @ `369226fbfb` | 2832 | 267 |
| `fsharp` | 731M | `main` @ `9ed6f114ca` | 16215 | 190 |
| `msbuild` | 263M | `main` @ `aa7242c83` | 12034 | 205 |
| `razor` | 114M | `archive` @ `8fcba40eb7` | 2 | 805 |
| `roslyn` | 3.3G | `main` @ `e086f211301` | 147704 | 1368 |
| `runtime` | 2.2G | `main` @ `063eed049a4` | 148482 | 221 |
| `scenario-tests` | 3.1M | `main` @ `5535de2` | 218 | 12 |
| `sdk` | 670M | `main` @ `db54c5ce77` | 121090 | 536 |
| `source-build-assets` | 1.2G | `main` @ `222c0cb1` | 1513 | 38 |
| `sourcelink` | 9.0M | `main` @ `f13979e` | 1405 | 48 |
| `symreader` | 7.1M | `main` @ `d598569` | 536 | 36 |
| `templating` | 46M | `archive` @ `7ce3ee46d` | 5 | 369 |
| `vstest` | 87M | `main` @ `6730c9732` | 3795 | 208 |
| `windowsdesktop` | 14M | `main` @ `d46765df` | 4423 | 218 |
| `winforms` | 360M | `main` @ `8ba7ccc33` | 11586 | 273 |
| `wpf` | 220M | `main` @ `08bcb8de3` | 6729 | 276 |
| `xdt` | 4.2M | `main` @ `53f4e4c` | 735 | 28 |
| `vmr-dotnet` | 5.7G | `main` @ `8b3b8fc9a76` | 18653 | 163 |

## `_shipped/net-11.0.1` — 25 components

| component | pinned commit | provenance |
|---|---|---|
| `NuGet.Client` | `75ad063a4` | vmr release/11.0.1xx @ 75ad063a418e |
| `arcade` | `7946ca21e` | vmr release/11.0.1xx @ 7946ca21ea5d |
| `aspnetcore` | `eaa350d1b3` | tag v11.0.1 (eaa350d1b3) |
| `cecil` | `006c59a` | vmr release/11.0.1xx @ 006c59a2ac27 |
| `command-line-api` | `87881de1` | vmr release/11.0.1xx @ 87881de1688f |
| `core` | `3e3ae8f9` | tag v11.0.1 (3e3ae8f9) |
| `deployment-tools` | `9353363` | vmr release/11.0.1xx @ 93533633795c |
| `diagnostics` | `12f34151` | vmr release/11.0.1xx @ 12f34151e3ac |
| `efcore` | `086d0a9f3e` | tag v11.0.1 (086d0a9f3e) |
| `emsdk` | `55c59018` | vmr release/11.0.1xx @ 55c59018d1b9 |
| `extensions` | `1e8c914781` | tag v11.0.1 (1e8c914781) |
| `fsharp` | `15c9bfcc54` | vmr release/11.0.1xx @ 15c9bfcc54dd |
| `msbuild` | `8be2f5cdd` | vmr release/11.0.1xx @ 8be2f5cdd5cb |
| `roslyn` | `1cf2776703a` | vmr release/11.0.1xx @ 1cf2776703aa |
| `runtime` | `ee358105ac0` | tag v11.0.1 (ee358105ac0) |
| `scenario-tests` | `bf443b9` | vmr release/11.0.1xx @ bf443b9c8a7e |
| `sdk` | `a0d53931b7` | vmr release/11.0.1xx @ a0d53931b701 |
| `source-build-assets` | `e50abce4` | vmr release/11.0.1xx @ e50abce4b31e |
| `sourcelink` | `ef35145` | vmr release/11.0.1xx @ ef35145e62bb |
| `symreader` | `287a665` | vmr release/11.0.1xx @ 287a665608d5 |
| `vstest` | `af35333ab` | public rel branch (internal shipped SHA unavailable) |
| `windowsdesktop` | `bb9f138d` | tag v11.0.1 (bb9f138d) |
| `winforms` | `008c8c10f` | tag v11.0.1 (008c8c10f) |
| `wpf` | `e393edb7a` | tag v11.0.1 (e393edb7a) |
| `xdt` | `a2d0f55` | vmr release/11.0.1xx @ a2d0f55ab47c |

## `_shipped/net-10.0.16` — 26 components

| component | pinned commit | provenance |
|---|---|---|
| `NuGet.Client` | `9e0132c1d` | vmr release/10.0.1xx @ 9e0132c1d902 |
| `arcade` | `a781696fc` | vmr release/10.0.1xx @ a781696fc26f |
| `aspnetcore` | `da0018c2d2` | tag v10.0.16 (da0018c2d2) |
| `cecil` | `e9cb201` | vmr release/10.0.1xx @ e9cb201f7037 |
| `command-line-api` | `106a2206` | vmr release/10.0.1xx @ 106a2206850c |
| `core` | `3e3ae8f9` | tag v10.0.16 (3e3ae8f9) |
| `deployment-tools` | `824fa3d` | vmr release/10.0.1xx @ 824fa3decc8a |
| `diagnostics` | `73f1fdca` | vmr release/10.0.1xx @ 73f1fdca8d9f |
| `efcore` | `39e202b6b1` | tag v10.0.16 (39e202b6b1) |
| `emsdk` | `71b90fe7` | vmr release/10.0.1xx @ 71b90fe765e6 |
| `fsharp` | `b611d184a1` | vmr release/10.0.1xx @ b611d184a141 |
| `msbuild` | `4b44a43ef` | vmr release/10.0.1xx @ 4b44a43ef05b |
| `razor` | `d4f5f975da` | vmr release/10.0.1xx @ d4f5f975da2f |
| `roslyn` | `3210e18c8b3` | vmr release/10.0.1xx @ 3210e18c8b34 |
| `runtime` | `e90aefe1c96` | tag v10.0.16 (e90aefe1c96) |
| `scenario-tests` | `cc52d6f` | vmr release/10.0.1xx @ cc52d6f7405e |
| `sdk` | `bd637bf4ff` | vmr release/10.0.1xx @ bd637bf4ff8e |
| `source-build-assets` | `e2c03e4d` | vmr release/10.0.1xx @ e2c03e4d282b |
| `sourcelink` | `e6a614b` | vmr release/10.0.1xx @ e6a614b6b2e0 |
| `symreader` | `b314525` | vmr release/10.0.1xx @ b314525dc64f |
| `templating` | `a27520511` | vmr release/10.0.1xx @ a275205115ba |
| `vstest` | `af35333ab` | public rel branch (internal shipped SHA unavailable) |
| `windowsdesktop` | `2117cd52` | tag v10.0.16 (2117cd52) |
| `winforms` | `cd6dfa6fa` | tag v10.0.16 (cd6dfa6fa) |
| `wpf` | `a31f4dd28` | tag v10.0.16 (a31f4dd28) |
| `xdt` | `3e42a71` | vmr release/10.0.1xx @ 3e42a713547c |

## Known gaps

- **vstest** ships from Microsoft's internal mirror
  (`dev.azure.com/dnceng/internal/_git/microsoft-vstest`), so the exact shipped commits
  (`46bf954ac4c3` for 11.0.1, `c05ffe01c4d4`/`8b1481b80fb5` for 10.0) do **not** exist in the
  public GitHub mirror. Both `_shipped` trees are pinned to public `origin/rel/18.14` instead.
  Treat vstest source as approximate.
- **razor** and **templating** are archived repos: their default branch (`archive`) is a 2-commit
  stub saying where the code went. **Razor compiler and tooling moved into `dotnet/roslyn`**; the
  **template engine moved into `dotnet/sdk`**. That's why they're in the 10.0 VMR manifest but not
  the 11.0.1xx one. For .NET 11, read Razor in `_shipped/net-11.0.1/roslyn` and templating in
  `_shipped/net-11.0.1/sdk`. For .NET 10 they're pinned separately. Full history is intact in both
  clones (razor: 805 tags; templating: 369 tags, 112 branches).
- `.NET 8`/`9` were deliberately not pinned — both EOL 2026-11-10, so out of scope.
