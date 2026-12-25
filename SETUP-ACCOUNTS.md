# Switching on customer accounts

Customers can create an account with **Google** or with **email and password** (any email: Gmail, iCloud, Yahoo…).
Anyone can browse the shop, but they need an account to place an order.

Until you finish these steps, the shop works exactly as before: anyone can order without an account.

Accounts are run by **Firebase Authentication** (from Google). It's free for up to 50,000 customers a month.

---

## 1. Create a Firebase project (about 3 minutes)

1. Go to **console.firebase.google.com** and sign in with your Google account.
2. Click **Create a project** (or **Add project**). Name it `amberquill`.
3. When it asks about Google Analytics, you can switch it **off**. Click **Create project**.

## 2. Switch on Google and email sign-in

1. In the left menu, open **Build → Authentication**, then click **Get started**.
2. On the **Sign-in method** tab:
   - Click **Google** → switch **Enable** on → choose your email as the support email → **Save**.
   - Click **Add new provider** → **Email/Password** → switch the first **Enable** on → **Save**.
     (Leave "Email link" off.)
3. Open the **Settings** tab → **Authorized domains** → **Add domain** → type `amberquill.vercel.app` → **Add**.

## 3. Get the four website settings

1. Click the **gear icon** next to "Project Overview" → **Project settings**.
2. Under **Your apps**, click the **`</>`** (Web) button.
3. Give it a nickname such as `AMBERQUILL website`. Leave "Firebase Hosting" **unticked**. Click **Register app**.
4. You'll see a block of code with `firebaseConfig`. You need four of its values:
   `apiKey`, `authDomain`, `projectId` and `appId`.

These four values aren't passwords: every website that uses Firebase shows them to its visitors.

## 4. Add them to Vercel

1. Open your project on **vercel.com** → **Settings** → **Environment Variables**.
2. Add these four, one at a time (tick all environments):

   | Name | Value (from step 3) |
   |---|---|
   | `VITE_FIREBASE_API_KEY` | the `apiKey` |
   | `VITE_FIREBASE_AUTH_DOMAIN` | the `authDomain` (ends in `.firebaseapp.com`) |
   | `VITE_FIREBASE_PROJECT_ID` | the `projectId` |
   | `VITE_FIREBASE_APP_ID` | the `appId` |

3. Go to **Deployments**, open the menu (**⋯**) on the newest one and choose **Redeploy**.
   The settings only take effect after a new deploy.

After about a minute, **SIGN IN** appears in the shop's menu and checkout asks for an account.

## 5. See how many people signed up

- In your owner dashboard (**amberquill.vercel.app/#admin**): the dark box at the top shows the total,
  plus today / this week / last 30 days, and the **SIGN-UPS** tab lists each person with their name,
  email, sign-in method and date.
- Firebase also lists every account under **Authentication → Users**. That's where you can delete or disable one.
