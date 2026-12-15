# Play Console answers: App content

Answers for the forms under Policy and programs > App content. The 2.5.0 release uses package io.github.dehshat.timberline. It omits INTERNET and declares POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED and USE_BIOMETRIC. AndroidX also defines a signature-protected internal receiver permission. App lock is optional. Android performs authentication and the app receives no biometric data.

## Data safety

- Does your app collect or share any of the required user data types? **No.**

  Google counts data as collected only when it is sent off the device. Timberline has no network access, and everything stays in on-device storage, so nothing is collected or shared.
- Because the answer is No, the form skips encryption in transit and the data types section.
- Account deletion: not applicable, since the app has no accounts.

The listing will then show "No data collected" and "No data shared with third parties".

## Privacy policy

Required for every app. Host store/privacy-policy.md at a public URL and paste the link. See release-guide.md for free hosting options.

## App access

All functionality is available without special access. There is no login.

## Ads

No, the app does not contain ads.

## Content rating

Start the IARC questionnaire and choose the category "All other app types". Answer No to every question about violence, sexuality, language, controlled substances, gambling, user-generated content shared with others, location sharing and digital purchases. Expect a rating of Everyone / PEGI 3.

## Target audience and content

- Target age groups: 18 and over. A budgeting app is aimed at adults, and choosing 18+ keeps it out of the Families program requirements.
- Appeals to children: No.

## News app

No.

## Health apps

No health features.

## Government apps

No.

## Financial features

Timberline is a personal budgeting tool. It does not offer banking, loans, payments, money transfers, investments, insurance or crypto. If the form offers a choice like "My app doesn't provide any financial features" or a budgeting option without financial services, pick that.

## Permissions

| Permission | Why |
|---|---|
| POST_NOTIFICATIONS | The optional evening check-in reminder. Asked only when you turn reminders on. |
| RECEIVE_BOOT_COMPLETED | Puts the reminder back on schedule after the phone restarts. |

The reminder uses an inexact alarm, so no exact alarm declaration is needed.
