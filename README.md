<div align="center">

# Cortex

**Your LMS results, timetable and GPA in one place, for students of UET Lahore.**

[![Live](https://img.shields.io/badge/live-Cortex-9B2242?style=flat-square)](https://cortexlms.vercel.app/)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_7-2D3748?style=flat-square&logo=prisma&logoColor=white)
![License: all rights reserved](https://img.shields.io/badge/License-All_rights_reserved-yellow.svg?style=flat-square)

English · [اردو](docs/i18n/README.ur.md) · [हिन्दी](docs/i18n/README.hi.md) · [简体中文](docs/i18n/README.zh-CN.md) · [Español](docs/i18n/README.es.md) · [Français](docs/i18n/README.fr.md) · [العربية](docs/i18n/README.ar.md)

</div>

## What it does

- Shows your official OBE results with a GPA for each semester, your CGPA and your progress toward the degree.
- GPA Lab: test marks on ungraded courses, or add future courses and see where your CGPA would land.
- Calculator: a GPA calculator for several semesters that can add new courses to your current record, and tell you what you need to reach a target CGPA.
- The data reading was checked against a live LMS account. The extension window itself has not been tried in Chrome yet.
- Assignments, to-dos, notes and a faculty directory. Google Classroom can bring your coursework in, when the site has it switched on. You still submit in Classroom.
- Attendance: the counts come in with your LMS sync, or you log classes yourself. Cortex shows your percentage against the 75% limit and how many classes you can still miss.
- Drive: browse your university Google Drive folder, read only.
- Six accent themes, light and dark mode, and a layout for phones. You can add it to your home screen.

## Connecting your LMS

The LMS login has an "I'm not a robot" check, so a server cannot sign in for you. Cortex reads your data from your own logged-in browser instead. It never sees or stores your LMS password.

### Browser extension (laptop or desktop)

1. In Cortex, open Settings, press Download Cortex Connect and unzip the file.
2. Open `chrome://extensions` (or `edge://extensions`), turn on Developer mode, click Load unpacked and choose the `cortex-connect` folder.
3. Reload Settings and press Connect LMS.

A small LMS window opens. Sign in, tick the captcha, and the sync runs and closes the window when it finishes.

### Bookmarklet (phones, or if you prefer not to install anything)

Copy the Cortex Sync bookmark from Settings. Log in to the LMS, then run the bookmark. It loads the sync script from Cortex, so later fixes reach you without adding it again.

### What gets synced

Profile, results with grades and teachers, course outlines, this semester's courses, attendance and the weekly timetable. Grades are stored as the university awarded them, because UET grades relatively and the same percentage can give different letters.

A sync only replaces LMS data. Courses, classes and notes you added by hand are left alone, and an outline you edited is not overwritten.

Limits worth knowing:

- Attendance appears once teachers start marking it. From then on a sync replaces the counts you logged yourself for that course.
- The timetable assumes period 1 starts at 8:00 and each period lasts an hour, unless the LMS gives clock times.
- The extension and the timetable import have been tested against made-up data, not yet against a live LMS account.

## Timetable from the department PDF

On the Schedule page, choose the department timetable PDF and pick your section. Cortex adds only your section's classes, with rooms and teachers, and leaves the ones you typed in. The file is read on your device, and this works on a phone too. The reader is built for the layout of the UET departmental timetable.

## Running it locally

```bash
npm install
cp .env.example .env
npm run dev        # http://localhost:3001
```

Set `AUTH_SECRET` in `.env` (`npx auth secret` prints one). The default database is a local SQLite file, and the schema is applied on first run. Under `npm run dev` you can sign in with just an email address.

Google sign-in and Drive are optional. Create a Web OAuth client with the redirect URIs `http://localhost:3001/api/auth/callback/google` and `http://localhost:3001/api/auth/callback/google-drive`, enable the Drive API, and set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`. Sign-in asks only for your email and profile. Drive access is requested when you click Connect Drive.

Google Classroom is off by default. To turn it on, enable the Classroom API, add the `classroom.courses.readonly` and `classroom.coursework.me.readonly` scopes to the consent screen, add the redirect URI `http://localhost:3001/api/auth/callback/google-classroom`, and set `GOOGLE_CLASSROOM=1`. Google treats these scopes as sensitive: until it verifies the app, students see a warning and no more than 100 of them can connect. A university can also block the app for its accounts.

### On a laptop with little memory

`next dev` needs over 1 GB. On a machine with less than 12 GB of RAM, `npm run dev` caps it, refuses to start when too little memory is free, and stops it before the machine freezes. This applies to anything that runs the `dev` script, not only a terminal. A production build without the built-in type check needs less:

```powershell
$env:LOW_MEMORY = "1"
npm run build
npm start -- -p 3001
```

Run `npm run typecheck` separately. There is no live reload in this mode, and email sign-in is not available, so use Google.

### Checks

```bash
npm test
npm run lint
npm run typecheck
```

## Deploying your own

Cortex runs on Vercel with a Neon Postgres database.

1. Set `DATABASE_URL` (pooled) and `DIRECT_URL` (direct).
2. Add `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` and `LMS_BASE_URL`.
3. Deploy. The build switches Prisma from SQLite to Postgres and creates the tables. It stops instead of dropping data if a schema change would lose any.
4. Add your production callback URIs in Google Cloud Console.
5. To use the extension with your own address, add it to `APPS` in `extension/background.js` and to `extension/manifest.json`.

## Built with

Next.js 16 (App Router and Server Actions), React 19, TypeScript, Tailwind CSS v4, Prisma 7 (SQLite locally, Postgres in production), Auth.js v5, TipTap and the Google Drive API. The LMS is an Odoo installation, read over its JSON-RPC interface.

## Grading scheme

The default is the UET Lahore letter table: A+ and A 4.0, A- 3.7, B+ 3.3, B 3.0, B- 2.7, C+ 2.3, C 2.0, C- 1.7, D+ 1.3, D 1.0, F 0, weighted by credit hours. You can change the percentage cutoffs for one course or all of them, or switch to linear interpolation.

## License

© 2026 Muhammad Abdullah. All rights reserved. You may read the code and run it for your own use. Publishing or selling it needs written permission. See [LICENSE](LICENSE).

<div align="center">
Built by a UET student, for UET students.
</div>
