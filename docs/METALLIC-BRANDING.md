# Metallic brand release candidate
Source: five owner-approved JPEGs from GASBOLA STAGING brand_assets AST-BRAND-01–05, checked against v3_assets on 2026-12-02. Actual source dimensions: 1024×1024 (logo/icon), 2064×512 (header), 1376×768 (OG/hero). Build script converts exact bytes to 7 local assets. JPEG background alpha is an approximate matte, not a native transparent original. OG center crop 1200×630. Icon shield recentered within 330px region on 512px canvas. Source JPEGs temporarily in feature branch for deterministic conversion, removed from final working tree. No Drive links in runtime.
Landing: snapshot of actual approved Tweight FC, isolated Cuan Hoki demo and legacy staging/test registry entries. Explicit labels, no claim test records are active. No invite secrets or account records included. User enters their privately received 12-character code; existing auth flow handles it. Snapshot is not a realtime public directory (backend intentionally unchanged).
Dark tokens across public, auth, player app and admin; Barlow Condensed 700/800 and Plus Jakarta Sans variable are self-hosted with system fallback; upstream SIL OFL license texts included. Native no-build ring with pointer interaction, keyboard controls, visibility/reduced-motion pauses. CMS hooks preserved. Existing manifest.webmanifest kept compatible; manifest.json identical. No backend, auth logic or database mutations. Browser test must pass along with existing CI; real device, accessibility and visual review remain required. Backend v1.9.19 deployment continues independently.

Asset conversion run 46821728383 SUCCESS; all seven optimized files are present at ac4532c, temporary source and conversion workflow removed from branch tree. First exact-candidate CI found two legacy assertions pinned to old hero and manifest path. Updated checks to validate current actual assets, dimensions, budgets, alpha header, manifest equality and CTA; retained authentication and truthful-pilot checks. No deployment before final CI.


Font-network regression in run 46822087286: poster test correctly rejected an unexpected third-party Google Fonts request. The fix removes the four remote font stylesheet links rather than weakening the existing network assertions. Local upstream font files are stored unmodified with licenses and source Git blob hashes:
- ofl/barlowcondensed/BarlowCondensed-ExtraBold.ttf — d5a6c7505459f142b20d65d3579e1b840462b75f
- ofl/barlowcondensed/BarlowCondensed-Bold.ttf — 9e480f467d703009e3abfce290b2ec2b7d24e188
- ofl/plusjakartasans/PlusJakartaSans[wght].ttf — 0cb13a998ed525ba226d911b10d6c4c4f923a961
- ofl/barlowcondensed/OFL.txt — 2f22ba6ca4dbc12145ae40b14c3368f387cba0e2
- ofl/plusjakartasans/OFL.txt — ea69b0ca12a02556c436680ea0a159efb7a748fa
New checks verify local font files, licenses, loaded font faces, and no Google Fonts network request. No backend, data or auth changes. Release remains gated by full CI and UAT.
