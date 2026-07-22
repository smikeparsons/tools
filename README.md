# App Hub

A personal website for launching your HTML apps, with a built-in panel to add
new apps and redesign the look — no code required after setup.

- `index.html` — the public hub page your visitors (you) see.
- `admin.html` — the "Add App" / "Manage Apps" / "Design" panel.
- `manifest.json` — the list of apps shown on the hub (managed automatically by admin.html).
- `theme.json` — the current design settings (managed automatically by the Design tab).
- `assets/` — shared CSS and JavaScript used by both pages.
- Your existing app files (e.g. `part121_study_app.html`) stay right where they are.

## One-time setup (about 10 minutes, all done in a browser — no terminal)

### 1. Create a GitHub account
Go to [github.com](https://github.com) and sign up if you don't already have an account. Free.

### 2. Create a new repository
- Click the **+** in the top right → **New repository**.
- Name it whatever you like (e.g. `app-hub`).
- Set it to **Public** (required for GitHub Pages on a free account).
- Click **Create repository**.

### 3. Upload these files
- On the new repo's page, click **Add file → Upload files**.
- Drag in every file and folder from this project (`index.html`, `admin.html`,
  `manifest.json`, `theme.json`, `assets/`, `.nojekyll`, and your existing app
  HTML files).
- Scroll down and click **Commit changes**.

### 4. Turn on GitHub Pages
- Go to the repo's **Settings** tab → **Pages** (left sidebar).
- Under "Build and deployment", set **Source** to **Deploy from a branch**.
- Set **Branch** to `main` and folder to `/ (root)`. Click **Save**.
- After a minute or two, GitHub shows your live URL, something like
  `https://yourusername.github.io/app-hub/`. That's your website.

### 5. Create an access token so the Add/Manage/Design panel can publish changes
- Go to [github.com/settings/personal-access-tokens/new](https://github.com/settings/personal-access-tokens/new).
- Give it a name like "App Hub admin".
- Under **Repository access**, choose **Only select repositories** and pick the
  repo you just created.
- Under **Permissions → Repository permissions**, set **Contents** to
  **Read and write**. Leave everything else as "No access".
- Click **Generate token**, then copy it (you won't be able to see it again).

### 6. Connect the admin panel
- Open `https://yourusername.github.io/app-hub/admin.html`.
- Fill in your GitHub username, repository name, and paste the token.
- Click **Save & test connection**.

That's it — from now on, adding an app, deleting one, or redesigning the site
is just filling in a form and clicking Publish. Changes take effect on your
live site within a minute or two.

## Adding a new app later
1. Open `admin.html` on your live site.
2. Go to the **Add App** tab.
3. Fill in a title, short description, category, and choose the `.html` file.
4. Click **Publish app**. It now shows up on your hub automatically.

## Redesigning the look
Go to the **Design** tab in `admin.html`. Change colors, font, card style,
layout, header text, and icon — the preview updates instantly. Click
**Publish design** when you're happy with it.

## Security notes
- The access token only has permission to read/write files in this one
  repository — it can't touch anything else in your GitHub account.
- The token is stored in your browser's local storage, not in the code or
  anywhere online. Don't use "Save & test connection" on a public/shared
  computer, and use **Forget saved token** if you ever need to clear it.
- If a token ever leaks, revoke it instantly from
  [github.com/settings/tokens](https://github.com/settings/tokens) and
  generate a new one.

## Local testing (optional)
Because the pages `fetch()` JSON files, opening `index.html` directly by
double-clicking it won't load your apps (browsers block local file fetches).
To preview changes on your own computer before uploading, run a tiny local
server from this folder:

```
python3 -m http.server 8000
```

then visit `http://localhost:8000/` in your browser.
