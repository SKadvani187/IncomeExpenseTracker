# Daybook

Daybook is a personal income and expense tracker for Android and iOS. Transactions, categories, friends, bank accounts, and import mappings live in a SQLite database on the device. The app uses Expo SDK 58, React Native 0.88, TypeScript, and Expo Router. Fonts ship with the app. Each ledger uses one currency chosen on first launch.

## Run locally

Install Node.js 24.3 or later in the 24.x line. From the project directory, install the locked dependencies once.

```sh
npm ci
```

### Android

Install Android Studio and configure the Android SDK, platform tools, Java, and an emulator or USB-debugging device. Use Android SDK Platform 37 and Build Tools 37.0.0. Start the emulator or connect the phone, then run the following command. The first build generates the native project and compiles the PDF reader.

```sh
npm run android
```

### iOS

On a Mac, install Xcode 26.4 or later, an iOS Simulator runtime, and CocoaPods. Open Xcode once to finish setup. From the project directory, build and launch Daybook.

```sh
npm run ios
```

For a connected iPhone, run `npm run ios -- --device` and configure signing when prompted. The deployment target is iOS 16.4 or later. Expo maintains the current platform prerequisites and local build instructions. [SDK 58 compatibility](https://docs.expo.dev/versions/v58.0.0/#platform-compatibility) · [Local builds](https://docs.expo.dev/guides/local-app-development/)

After the first native development build, `npm start` starts Metro for ordinary TypeScript edits. Rebuild the app after changing native dependencies. Use the Daybook development build for PDF import because the reader includes native code.

For an offline cold-start check, install a build with its JavaScript bundled. Use `npx expo run:android --variant release` on Android or `npx expo run:ios --configuration Release` on a Mac. These are local verification builds. Store distribution requires the platform’s signing and release setup.

## Build an APK on GitHub

The [Build Android APK](.github/workflows/android-apk.yml) workflow builds a release APK in GitHub Actions. It needs no Expo account or secrets.

- **Manual build:** open the repository's **Actions** tab, select **Build Android APK**, and choose **Run workflow**. When the run finishes, download the APK from the run's **Artifacts** section. Artifacts are kept for 30 days.
- **Release build:** push a version tag. The workflow attaches the APK to a new GitHub Release.

```sh
git tag v1.0.0
git push origin v1.0.0
```

The APK is signed with the Expo template's debug keystore. It installs on any Android 7+ phone with "Install unknown apps" allowed, and later builds install over it. It is not suitable for Google Play, which requires your own upload key.

## Using the ledger

- **Add transaction** opens with Expense, today’s local date, and the amount field focused. Pick a category and save. Expand Details for the account, note, date, and friend. Tapping a saved row opens editing. After deletion, use Undo on a main tab.
- **Dashboard** shows monthly personal income, personal expenses, net income, and account balances from recorded movements. Tap the month label to jump between months and years, a bar to select a month, or a category to inspect its entries.
- **Transactions** supports monthly history, search, and filters. Use Import statement to choose a bank account, inspect the file, map columns when needed, and review individual decisions before confirming.
- **Friends** shows linked activity and balances. A friend tag records context. A shared bill records who paid and each participant’s share. For a repayment, enter the partial amount or select the full outstanding balance. With several participants, the ledger tracks your balances with each person.

## Statement fixtures

Copy a fixture to the device’s Files or Downloads folder and choose it from **Transactions → Import statement**. The files contain synthetic data. The bank names identify example layouts.

| File | Layout and expected behavior |
| --- | --- |
| [Harbor CSV](fixtures/harbor-debit-credit.csv) | Separate debit and credit columns. Contains a 1,200 dinner debit and two repayment credits of 200 and 400. Matches existing shared-bill and repayment entries when the account, dates, and amounts agree. |
| [Orchard Excel](fixtures/orchard-signed.xlsx) | Excel date cells and one signed amount column. On an empty ledger, adds income of 3,200 and an expense of 85.75. |
| [Custom CSV](fixtures/custom-columns.csv) | Semicolon-delimited file with unfamiliar headings. Map Booked on to Date, Counterparty to Description, and Change to Amount. Choose Day / month. Two genuine purchases of 12.50 share the same date and description. |
| [Mill PDF](fixtures/mill-statement.pdf) | Selectable text with a Date / Description / Amount header. Extracts a 20.50 expense and 155.00 income. |
| [Sample app ledger PDF](fixtures/app-ledger.pdf) | Synthetic customer ledger with You Gave, You Got and Balance columns. Includes a payment whose empty column requires a direction choice. |

### Import a report from another app

Open **Transactions → Import statement → Khatabook / other app PDF**. Choose Cash or a bank account, then select a detailed transaction PDF. For Khatabook, open the customer's khata, tap PDF, select the dates, and download the report. [Khatabook help](https://khatabook.com/help/en-us/category/X1igMBAAAGYIa_gg/)

Daybook recognizes English tables with You Gave / You Got, Cash In / Cash Out, or Type / Amount columns, including supported layouts with a trailing balance. Check money out and money in from your own perspective. Choose a direction when the text loses an empty column. Preview the categories and suggested matches before confirming. Only include actual payments you want recorded as personal income or expenses. Use Exclude for unpaid invoices and other credit-only entries.

The importer ignores recognized totals and opening or closing balances. It shows unresolved rows for review. Scanned pages and unfamiliar layouts need a selectable-text transaction export in a supported layout. Compatibility was tested with synthetic reports. Individual app versions and export languages can use different layouts.

CSV supports quoted fields and common delimiters. Excel supports worksheet selection. Bank-specific mappings are saved on confirmation. Ambiguous numeric dates require an explicit date order before those rows can be added. Amounts use a decimal point, with optional thousands separators.

PDF extraction runs locally using PDFKit on iOS and PDFBox on Android. The parser handles one transaction per text line under a Date / Description (or Narration) / Amount header. It also handles separate Debit and Credit columns when both contain a value or a dash. Image-only statements, locked documents, and other page layouts may require a CSV or Excel export.

A possible duplicate is a review decision. Matching attaches the statement row to an existing transaction. **Add separately** keeps an independent purchase. **Exclude** leaves the row out. The confirmation summary distinguishes new entries, matched or excluded rows, and unresolved rows.

## Verification

```sh
npm test
npm run typecheck
npm run lint
npx expo export --platform android --platform ios
```

The automated suite exercises month boundaries, currency precision, repeat imports from two layouts, ambiguous dates, identical purchases, friend balances, and rollback. The persistence test closes and reopens a real SQLite file through the same storage code used by the app. The Mill fixture was also independently text-extracted and passed through the statement preview parser.

For a device smoke test, use a fresh installation and choose INR.

1. Add a January 31, 2026 expense and a February 1 income. Switch months and compare each dashboard total with the corresponding history. Edit the date and verify that the entry changes months.
2. Import the Harbor and Orchard files into a fresh bank account. Import each again and confirm the suggested matches. Each second import should report zero new entries.
3. Create Alex. In another empty bank account, record a January 31 dinner of 1,200, paid by you and split equally. Your account movement should be −1,200, personal Food spending 600, and Alex’s debt 600. Record repayments of 200 on February 1 and 400 on February 2 to the same account. The balance owed falls to 400, then zero. Personal spending stays 600, and the net account movement is −600. Import Harbor into this account and confirm three matches.
4. Create a category and save a custom import mapping. Force-close the bundled app, enable airplane mode, and reopen it. Check the ledger, categories, friend balances, and saved mapping using a locally available copy of the fixture.

The local verification environment produced Android and iOS JavaScript bundles and resolved the PDF module for both platforms. Native compilation, device file picking, native PDF extraction, and visual checks still require an Android device or emulator and an iOS device or simulator.
