# Tájépítész számológép

Offline használatra tervezett, magyar nyelvű Expo-alkalmazás tájépítész hallgatóknak és mérnököknek. A három fül alapműveleteket, mértékegység-átváltást, valamint méretarány-, lejtés- és rétegtérfogat-számítást kínál.

## Megjelenés

A fejlécből választható az öt képes téma. A Pasztell kert az alapértelmezett. A témák a három fül illusztrációit és színeit állítják. A 13 képfájl az alkalmazással együtt érkezik.

## Napló

A sikeres számítások és átváltások a Napló fülön jelennek meg. A bejegyzéseknél a **Megjegyzés hozzáadása** vagy a **Megjegyzés szerkesztése** gombbal írható szöveg, amely a **Mentés** gombbal rögzíthető. A napló helyben tárolódik, és offline is elérhető.

## Futtatás fejlesztéshez

A projekthez Node.js 24-et használunk.

```powershell
npm.cmd ci
npm.cmd run web
```

Az `npm.cmd start` a mobilos Expo fejlesztői szervert indítja. Android emulátorhoz az `npm.cmd run android` használható. Az `npm.cmd run ios` helyi iOS-szimulátorral macOS-en fut. Windowsról a távoli szimulátor is használható. [Expo iOS-tesztelés Mac nélkül](https://docs.expo.dev/eas/simulators/how-to/work-without-a-mac/)

Az átvételhez külön telepíthető iOS- és Android-build szükséges. Mindkettőn ellenőrizendő az indítás repülő módban, a magyar bevitel és az azonos számítási eredmények.

## Safari-webapp és GitHub Pages

Az `npm.cmd run build:web` létrehozza a telepíthető webes változatot a `dist-web` mappában. Az első online megnyitás után a service worker eltárolja a számológépet, a témákat és az ikonokat offline használathoz.

GitHubon töltsd fel a projekt forrását a választott repóba. A repó **Settings → Pages → Build and deployment → Source** beállításánál válaszd a **GitHub Actions** lehetőséget. Az **Actions → GitHub Pages → Run workflow** indítja az első közzétételt. A workflow az alapértelmezett ágra érkező további pushoknál automatikusan fut, és a Pages alapútvonalát is beállítja.

Az elkészült Pages-linket iPhone-on Safariban nyisd meg. A **Megosztás → Hozzáadás a Főképernyőhöz** képernyőn kapcsold be a webappként való megnyitást. Az appikonról egyszer indítsd el internetkapcsolattal, hogy az offline fájlok letöltődjenek. [Apple útmutató](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)

## Napi idézet

A GitHub Pages workflow budapesti idő szerint 04:17-kor kér egy véletlen idézetet a Citatum összes kategóriájából. Az adott napi idézetet a workflow újrafuttatáskor is megtartja, amíg rendelkezésre áll a gyorsítótárban. Az app mind a négy fülön ugyanazt az idézetet és forráslinket mutatja.

Az aktiváláshoz regisztrált Citatum-felhasználónév és az e-mailben igényelt egyedi API-kód kell. A GitHub-repó **Settings → Secrets and variables → Actions** oldalán hozd létre a `CITATUM_USERNAME` és `CITATUM_API_KEY` repository secreteket, majd indítsd el a **GitHub Pages** workflow-t. A Citatum kéri a megjelent app linkjének megosztását is. [Citatum API](https://www.citatum.hu/api.php)

## Telepíthető iPhone tesztverzió

Az `iphone-preview` EAS-profil belső terjesztésű, fizikai iPhone-ra szánt buildet készít. Az első buildhez Expo-bejelentkezés, aktív Apple Developer Program-tagság és az iPhone regisztrációja szükséges. Futtasd a parancsokat a projektmappából.

```powershell
$env:EAS_NO_VCS = '1'
$env:EAS_PROJECT_ROOT = (Get-Location).Path
npx.cmd eas-cli@latest login
npx.cmd eas-cli@latest init
npx.cmd eas-cli@latest device:create
npx.cmd eas-cli@latest build --platform ios --profile iphone-preview
```

Nyisd meg az eszközregisztrációs linket az iPhone-on. A build elkészülte után az EAS külön telepítési linket ad. [Expo belső terjesztés](https://docs.expo.dev/build/internal-distribution/)

## Ellenőrzés

```powershell
npm.cmd test
npm.cmd run typecheck
```

Próbáld ki az `1,25 ha → 12 500 m²` átváltást, majd az alábbi számításokat.

- A **Tájépítészet → Méretarány** eszközben állítsd be, hogy 1 cm a terven 200 cm a valóságban. A terven mért 2,5 cm így 5 m (500 cm) a valóságban.
- Az **Átváltás** fülön a **Terület ↔ térfogat** módhoz vastagságot is meg kell adni. A 24 m²-es felület 7,5 cm-es réteggel 1,8 m³, illetve 1800 L. Ugyanazzal a vastagsággal az átváltás visszafelé is működik.
