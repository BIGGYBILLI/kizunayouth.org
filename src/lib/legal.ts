// Plain-language privacy and cookie copy for a site that collects almost
// nothing. Keep every claim here true of the build: no analytics, no ad
// trackers, no accounts for visitors, and the only cookie is the admin session.

export type LegalSection = {
  id: string
  jp: string
  title: string
  paragraphs: string[]
  bullets?: string[]
  note?: string
}

export type LegalPage = {
  eyebrow: string
  titleBefore: string
  titleAccent: string
  lead: string
  updated: string
  sections: LegalSection[]
}

const UPDATED = '6 December 2026'
const CONTACT_EMAIL = 'kizunayouth.co@gmail.com'

export const PRIVACY_PAGE: LegalPage = {
  eyebrow: 'Privacy · 個人情報',
  titleBefore: 'What we do with',
  titleAccent: 'your information.',
  lead: 'Kizuna Youth Project is a student-led project, not a data business. We do not sell information, we do not run advertising or analytics trackers, and the public website does not create an account for you. This page explains the little data we do handle, in plain words.',
  updated: UPDATED,
  sections: [
    {
      id: 'who-we-are',
      jp: '運営',
      title: 'Who is responsible for your data',
      paragraphs: [
        'Kizuna Youth Project (“Kizuna”, “we”, “us”) is the operator of this website and the controller of the information described here. You can reach us about anything on this page at ' +
          CONTACT_EMAIL +
          '.',
        'We are a student-led project working with students in India, the Philippines and Bangladesh. We do not have a data protection officer; privacy questions go to the same address and are answered by a member of the team.',
      ],
    },
    {
      id: 'what-we-collect',
      jp: '収集',
      title: 'What we collect',
      paragraphs: ['We keep this deliberately small. There are three cases.'],
      bullets: [
        'Messages you send us. If you email us, message us on Instagram, or send the workshop request form, we receive what you write — typically your name, school or city, your email address and the details of what you need. That correspondence lives in our email inbox or social media inbox.',
        'The workshop request form. The form on the workshop page does not submit to our servers. It builds an email in your own email app, so nothing reaches us until you press send yourself. What you see in that draft is exactly what we would receive.',
        'Technical data from hosting. Like any website, the servers that deliver these pages (GitHub Pages, and Cloudflare if you reach us through our own domain) process your IP address, browser type and the page you requested in order to serve the site and keep it secure. We do not receive or analyse those logs.',
      ],
      note: 'We do not ask for, and do not want, sensitive information such as identity documents, passport numbers, bank details or health information through this website. Send documents only when a team member has asked for a specific one through a channel you trust.',
    },
    {
      id: 'cookies',
      jp: 'クッキー',
      title: 'Cookies and local storage',
      paragraphs: [
        'The public website sets no cookies. The only cookie we ever set is the sign-in cookie for Kizuna administrators, which is described in our cookie policy.',
        'Your light or dark theme choice is stored in your browser’s local storage under the name kizuna-theme. It stays on your device, is never sent to us, and is not used to identify you.',
      ],
    },
    {
      id: 'why',
      jp: '目的',
      title: 'Why we use it',
      paragraphs: ['We use the information above only to:'],
      bullets: [
        'Answer your question and give you the guidance or service you asked for.',
        'Arrange a school workshop, including the practical planning with your school.',
        'Keep a record of a service we are providing to you, such as an application or visa enquiry.',
        'Keep the website and the admin area secure.',
      ],
      note: 'We do not use your information for automated decision-making, profiling or advertising, and we do not add you to a marketing list.',
    },
    {
      id: 'sharing',
      jp: '共有',
      title: 'Who else sees it',
      paragraphs: [
        'We do not sell your information and we do not share it for advertising. It is seen only by team members who need it to answer you or to run a service you asked for.',
        'A few service providers process data on our behalf so the site and our correspondence can exist: GitHub (which hosts the public pages), Cloudflare (which serves our domain and the admin area when it is live), and the providers behind our email and social media inboxes. They process data under their own terms and security commitments.',
        'We will disclose information if the law requires it, or where it is necessary to protect someone’s safety.',
      ],
    },
    {
      id: 'retention',
      jp: '保存',
      title: 'How long we keep it',
      paragraphs: [
        'We keep correspondence for as long as it is useful: while we are helping you, and for a short period afterwards in case you come back with a follow-up. When it is no longer needed we delete it.',
        'You can ask us to delete your correspondence at any time and we will do so unless we are required to keep it for a legal or accounting reason, in which case we will tell you.',
      ],
    },
    {
      id: 'rights',
      jp: '権利',
      title: 'Your choices and rights',
      paragraphs: [
        'Write to ' +
          CONTACT_EMAIL +
          ' and we will help. Depending on where you live, you may have the right to:',
      ],
      bullets: [
        'Ask what information we hold about you, and receive a copy.',
        'Have inaccurate information corrected.',
        'Ask us to delete information we no longer need.',
        'Object to or restrict how we use it.',
        'Withdraw a consent you gave earlier, such as permission to use a photograph.',
        'Complain to your local data protection authority.',
      ],
      note: 'We answer privacy requests within 30 days. We may ask you to confirm you are the person the information is about, so that we do not hand someone else’s data to the wrong person.',
    },
    {
      id: 'students',
      jp: '学生',
      title: 'Students and younger visitors',
      paragraphs: [
        'This site is written for secondary school and university students. If you are under 18, please involve a parent or guardian before sending us personal details, and before agreeing to any paid service.',
        'In school workshops, photographs and short videos are taken only with the school’s permission and under the school’s own rules about student images. A student or guardian can ask us to remove a photograph at any time.',
      ],
    },
    {
      id: 'security',
      jp: '安全',
      title: 'How we protect it',
      paragraphs: [
        'The website is served over HTTPS. The admin area is password-protected, limited to one account, rate-limited against repeated guesses, and never indexed by search engines. Uploads are size-limited and restricted to image formats.',
        'No system is perfect. If we ever learn of a breach affecting your information, we will tell the people affected and the relevant authority where the law requires it.',
      ],
    },
    {
      id: 'changes',
      jp: '変更',
      title: 'Changes to this policy',
      paragraphs: [
        'If the way we handle information changes — for example if we add a service that stores enquiries on our own servers — we will update this page and change the date at the top. Please check back occasionally.',
      ],
    },
  ],
}

export const COOKIES_PAGE: LegalPage = {
  eyebrow: 'Cookies · クッキー',
  titleBefore: 'The short version:',
  titleAccent: 'almost no cookies.',
  lead: 'This website is built to work without tracking you. Visitors get no advertising cookies, no analytics cookies and no third-party cookies. There is nothing to opt in to, because there is nothing optional to set. Here is the full detail.',
  updated: UPDATED,
  sections: [
    {
      id: 'what-are-cookies',
      jp: '概要',
      title: 'What a cookie is',
      paragraphs: [
        'A cookie is a small text file a website asks your browser to store, and sends back on later requests. Cookies are used for things like keeping you signed in, remembering a preference or, in the advertising industry, following you between sites.',
        'Related technologies — local storage, session storage — store data in your browser in a similar way but are not sent to the server with every request.',
      ],
    },
    {
      id: 'visitor-cookies',
      jp: '訪問者',
      title: 'Cookies for visitors: none',
      paragraphs: [
        'Reading this site sets no cookies at all. We do not run Google Analytics, Meta Pixel, heat maps, session recording or any other tracker, and we do not embed advertising.',
        'Because we set no non-essential cookies, you will not see a consent banner here. There is nothing to consent to.',
      ],
    },
    {
      id: 'local-storage',
      jp: '保存',
      title: 'The one thing stored in your browser',
      paragraphs: [
        'The site remembers whether you prefer the light or dark theme. It saves that choice in your browser’s local storage under the name kizuna-theme.',
        'This value never leaves your device, contains no identifier, and is not used to recognise you. Clearing your browser storage, or using a private window, simply means the site follows your system theme again.',
      ],
    },
    {
      id: 'admin-cookie',
      jp: '管理者',
      title: 'The admin sign-in cookie',
      paragraphs: [
        'If — and only if — the Kizuna administrator signs in to the private editing area, the server sets one cookie named kizuna_admin. It holds a signed session token, not your password.',
      ],
      bullets: [
        'Purpose: to keep the administrator signed in for up to 7 days.',
        'Type: strictly necessary. Without it the admin area cannot work.',
        'Flags: HttpOnly (not readable by scripts), SameSite=Strict (not sent by other sites), Secure on HTTPS.',
        'Scope: only the admin API on this site. It is never used for advertising, analytics or tracking.',
        'Removal: signing out deletes it, and you can also delete it in your browser settings.',
      ],
      note: 'If you are not a Kizuna administrator, this cookie never appears for you.',
    },
    {
      id: 'third-parties',
      jp: '第三者',
      title: 'Third-party requests',
      paragraphs: [
        'The pages are hosted by GitHub Pages, and the private admin area and any domain of ours are served through Cloudflare. Those providers see the requests needed to deliver the site, as any web host does, and set no tracking cookies of their own through this site.',
        'Web fonts are loaded from Google Fonts. That request tells Google your IP address and browser, but it does not set a cookie on this site and we receive no data from it.',
      ],
    },
    {
      id: 'control',
      jp: '管理',
      title: 'How to control cookies',
      paragraphs: [
        'You can block or delete cookies in your browser settings, and you can use a private window to start clean. Blocking storage for this site will not break the public pages; it only prevents the theme choice from being remembered, and it would stop an administrator from staying signed in.',
        'Your browser’s help pages explain where these settings live for Chrome, Safari, Firefox and Edge.',
      ],
    },
    {
      id: 'changes',
      jp: '変更',
      title: 'If this changes',
      paragraphs: [
        'If we ever add something that sets an optional cookie — for example a video embed or a contact form that stores submissions — we will list it here first and, where the law requires it, ask for your consent before it loads. The date at the top of this page shows when it was last reviewed.',
      ],
    },
  ],
}

export { CONTACT_EMAIL, UPDATED }
