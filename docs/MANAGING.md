# Managing the Aventurine website

Open `https://n9fpw92n52-netizen.github.io/aventurine-site/admin.html` and sign in with your GitHub key, the same one as before.

## Everyday work
- **Nothing changes on the website until you press Publish.** The site updates about a minute later.
- **Add a dress:** Dresses, Add a dress. Add photos, both names, colours and collections, tick "Show this dress on the website", then Publish.
- **Hide a dress:** untick "Show this dress on the website". Delete removes it for good, though earlier versions can still be restored.
- **Check a dress:** each of the 10 dresses is marked "To check", because its name and text were written from the photo. Correct it, then press "I have checked this dress". The fabric text stays hidden until you tick that it is correct.
- **Collections** appear by themselves once they hold a visible dress. Signature shows featured dresses, and New arrivals shows dresses marked new.
- **Questions:** some answers about sizes, alterations and delivery are hidden until you confirm them under Website content, Questions.
- **Journal and testimonials** stay off the website until you publish the first one. Only use real customers' words, with their permission.
- **360° view:** upload a video of the dress making one slow full turn, up to 20 MB.
- **Links page:** the code printed on dress tags opens `/links/`, which lists the website, WhatsApp and your social accounts. Add TikTok, Snapchat or Telegram under Settings, Social media. Never change this address, because printed codes point to it.
- **Undo a mistake:** Settings, Backup and history, Load this version, then Publish.

## Turning on appointments in the dashboard (once, free)
Until this is done, booking requests and messages arrive on WhatsApp.
1. Create a free project at supabase.com.
2. In the dashboard open Settings, Private database, and press "Copy the setup file". In Supabase open SQL Editor, paste it and press Run.
3. In Supabase open Authentication. Add a user with your email and a strong password, and turn off "Allow new users to sign up".
4. In SQL Editor, run the last line of the setup file with your email in it.
5. Copy the Project URL and the **publishable** key into Settings, Private database. Press Test, then Publish. Never paste a secret key.

Then set opening days, appointment length and closed dates under Appointments, Availability. Requests wait for you to approve them. The dashboard writes the WhatsApp message, and you press send.

Free Supabase projects pause after about a week without visits. While paused, bookings go to WhatsApp again. Press "Resume project" on supabase.com to switch it back on.

## Safety
- Your GitHub key should reach only the `aventurine-site` repository, with "Contents: Read and write".
- Sign out (Settings, Sign-in) on shared devices. If a key is lost, delete it on GitHub and make a new one.
- Customer names and numbers are stored only in the private database, never in the website files.

## For developers
`data.json` holds all content. `assets/js/render.js` turns it into pages, both in the dashboard and through `node tools/build.mjs`. Do not edit the generated pages by hand. `backend/schema.sql` is the database, and `tests/README.md` explains the tests.
