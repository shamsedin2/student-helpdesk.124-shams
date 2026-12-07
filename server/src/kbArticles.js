// Starter knowledge-base articles. Staff can edit these or add more in the app.
// Article text uses simple formatting: "## " headings, "- " bullets, "1. " steps, **bold**.
module.exports = [
  {
    category: 'Wi-Fi/Internet',
    title: "Can't connect to campus Wi-Fi",
    summary: 'Step-by-step fixes for when your laptop or phone will not join the campus wireless network.',
    body: `Most Wi-Fi problems can be fixed in a few minutes. Try these steps in order.

## 1. Check the basics
- Make sure Wi-Fi is turned on and **Airplane mode is off**.
- Move closer to an open area. Thick walls and stairwells can block the signal.
- Check whether friends nearby can connect. If nobody can, it may be an outage: submit a ticket marked **Urgent**.

## 2. Forget the network and join again
1. Open your Wi-Fi settings.
2. Select the campus network and choose **Forget this network**.
3. Join it again and sign in with your campus username and password.

## 3. Restart your device
A full restart (not just closing the lid) clears most network errors.

## 4. Check your password
If you recently changed your campus password, your device may still be trying the old one. Forget the network and sign in again with the new password.

## Still not working?
Submit a ticket and include your device type (for example, "Windows laptop" or "iPhone"), the building and room, and a screenshot of any error message.`,
  },
  {
    category: 'Password/Account',
    title: 'Reset a forgotten campus password',
    summary: 'How to get back into your account if you forgot your password or are locked out.',
    body: `## Reset it yourself
1. Go to the campus account self-service page from the student portal.
2. Choose **Forgot password**.
3. Verify your identity with your recovery email or phone.
4. Create a new password (at least 8 characters, with letters and numbers).

## Locked out after too many tries?
Accounts unlock automatically after **30 minutes**. Wait, then try again carefully.

## After you reset
- Update the password on your phone's email app and on campus Wi-Fi.
- Old saved passwords in your browser can lock you out again, so update those too.

## When to submit a ticket
Submit a ticket if you no longer have access to your recovery email or phone. For your security, IT will verify your identity before resetting it. **IT will never ask for your password.**`,
  },
  {
    category: 'Printer',
    title: 'My print job did not come out',
    summary: 'What to check when you send something to a campus printer and nothing prints.',
    body: `## Check the queue first
- Make sure you picked the correct printer name for your building.
- Open the print queue on your computer. If the job says **Error** or **Paused**, cancel it and print again.

## At the printer
- Look for messages like **Paper jam**, **Out of paper** or **Low toner** on the screen.
- If the printer uses release stations, sign in or tap your ID card to release your job.

## Check your print balance
If your printing balance is too low, jobs are held until you add funds.

## Report a broken printer
Submit a ticket with the **printer name or location** and a photo of any error on the printer's screen.`,
  },
  {
    category: 'Email',
    title: 'Set up campus email on your phone',
    summary: 'Add your student email account to an iPhone or Android phone.',
    body: `## iPhone
1. Install the **Microsoft Outlook** app (recommended), or open **Settings > Mail > Accounts > Add Account**.
2. Enter your full campus email address and password.
3. Approve the sign-in with multi-factor authentication if asked.

## Android
1. Install the **Microsoft Outlook** app from the Play Store.
2. Tap **Add account** and enter your campus email address.
3. Sign in and approve the request if prompted.

## Not receiving new mail?
- Check that your phone has an internet connection.
- Remove the account and add it again, especially after a password change.
- Check your **Junk** folder in the web version of email.`,
  },
  {
    category: 'Classroom Technology',
    title: 'Projector or display not showing my laptop',
    summary: 'Quick fixes to get your screen on the classroom projector or TV.',
    body: `## Connect
1. Plug the HDMI cable (or adapter) firmly into your laptop.
2. On the wall panel or remote, select the matching input (for example, **HDMI 1** or **Laptop**).
3. Turn the projector on and wait about 30 seconds for it to warm up.

## Show your screen
- **Windows:** press **Windows key + P** and choose **Duplicate**.
- **Mac:** open **System Settings > Displays** and turn on **Mirror**.

## No sound?
Choose the projector or HDMI device as your sound output in your computer's sound settings.

## Class starting soon?
If a class is in session and nothing works, submit a ticket marked **Urgent** with the **building and room number**.`,
  },
  {
    category: 'Software',
    title: 'Install Microsoft Office for free',
    summary: 'Students can install Word, Excel, PowerPoint and more with their campus account.',
    body: `1. Sign in to the Microsoft 365 web portal with your **campus email and password**.
2. Click **Install apps** and choose **Microsoft 365 apps**.
3. Open the downloaded installer and follow the steps.
4. Open Word and sign in with your campus account to activate it.

## Tips
- You can install Office on several devices, including phones and tablets.
- If Office says "unlicensed", sign out of any personal Microsoft account and sign in with your campus account.`,
  },
  {
    category: 'Computer Hardware',
    title: 'Laptop is very slow or freezing',
    summary: 'Simple steps that speed up a slow computer before you bring it to IT.',
    body: `## Try these first
1. **Restart** your computer. Many slow computers have not been restarted in weeks.
2. Install pending updates (Windows Update or macOS Software Update).
3. Close browser tabs you are not using. Each tab uses memory.
4. Check free disk space. Try to keep at least **10 GB** free.

## Check for problems
- On Windows, open **Task Manager** (Ctrl + Shift + Esc) to see what is using the CPU or memory.
- On a Mac, open **Activity Monitor**.

## Bring it to IT if
- The computer makes clicking or grinding noises.
- It shuts down by itself or gets very hot.
- You see a blue screen or a folder with a question mark at startup.

Back up your important files before any repair.`,
  },
  {
    category: 'Password/Account',
    title: 'Set up multi-factor authentication (MFA)',
    summary: 'Protect your account with a second sign-in step using your phone.',
    body: `Multi-factor authentication means that even if someone learns your password, they still cannot get into your account.

## Set it up
1. Install the **Microsoft Authenticator** app on your phone.
2. Sign in to your campus account security page on a computer.
3. Choose **Add sign-in method > Authenticator app** and scan the QR code with the app.

## Getting a new phone?
Set up the Authenticator app on the new phone **before** you reset the old one. If you already lost access, submit a ticket and IT will verify your identity and help you.`,
  },
];
