# Equipment Checkout V2
###### By: Asher Virgona

Check equipment in and out at a location. Each location runs the program on one computer, which keeps the records there in a SQLite database (`checkouts.db`), so it works even when the network is down.

The location's folder on the server holds everything the RSOs need:

- **`checkouts.xlsx`**: an Excel copy of every record, updated after every change.
- **`ticketList.json`**: a ticket for every returned item.
- **`createTickets.ps1`**: RSOs copy it to their computer and run it there to turn the ticket list into `tickets.txt`. Setup puts it there once.

## How it's laid out

```
C:\equipment_checkout\          this repository, cloned onto the location's computer
  setup.ps1                     run once after cloning
  start.cmd                     starts the program
  config.json                   the location's name and server folder (setup.ps1 writes it)
  checkouts.db                  the records
  pending-tickets.json          tickets waiting to be added to the ticket list on the server
  server.js, lib\, public\, ... the program itself

\\jus00adc1140\RSO_ComputerCheckouts\46-water-street\
                                the location's server folder
  checkouts.xlsx                the Excel copy
  ticketList.json               tickets waiting to be made
  createTickets.ps1             RSOs copy this to their computer to make tickets.txt (setup puts it here)
  tickets.txt                   only when the admin page makes it (see Making tickets.txt again)
```

The program keeps the Excel copy and the ticket list in the server folder itself. `setup.ps1` puts `createTickets.ps1` there once, and nothing replaces it after that. Each location needs its own server folder: two locations sharing one would overwrite each other's Excel copy.

## What you need

On the location's computer:

- [Node.js](https://nodejs.org), version 22.13 or newer (the current LTS is best; npm comes with it).
- Git, to clone the repository (or download the ZIP from GitHub and unzip it).
- GlobalProtect connected to Canada East during setup, so npm can download the program's modules. After that, the program runs without it; it just can't update the server folder until the server can be reached.

## Setting up a location

Step-by-step guides with pictures, for the people setting up and running each location: **`setup_readme.pdf`** (installing and setting up), **`start_readme.pdf`** (starting the program each day) and **`usage_readme.pdf`** (using every feature of the checkout and admin pages).

1. Clone the repository onto the location's computer:
   ```
   git clone https://github.com/5321Asher/ops-computer-checkout.git C:\equipment_checkout
   ```
2. Connect GlobalProtect (Canada East), then right-click **`setup.ps1`** in that folder and choose **Run with PowerShell**. It asks for:
   - the location's name, e.g. `46 Water Street`, shown at the top of the pages;
   - the location's server folder, e.g. `\\jus00adc1140\RSO_ComputerCheckouts\46-water-street`. Use the full `\\server\share\...` path, so it works even where the share isn't mapped to a drive letter. If the folder doesn't exist yet, setup offers to create it.

   It saves both in `config.json`, copies `createTickets.ps1` to the server folder if it isn't there yet, then installs the program's modules with `npm ci` (like `npm install`, but exactly the versions in `package-lock.json`).
3. Open `createTickets.ps1` in the server folder in Notepad, and fill in `$ServerFolder` at the top with the server folder's full path **as the RSOs' computers reach it** (it can be different from the path the location's computer uses), e.g. `$ServerFolder = '\\jus00adc1140\RSO_ComputerCheckouts\46-water-street'`. Save it.
4. Start it: double-click **`start.cmd`** in the folder. It opens http://localhost:3000 in the browser after a few seconds. Or run `npm start` in the folder (type `cmd` in the folder's address bar in File Explorer and press Enter to open a Command Prompt there), then Ctrl+click the http://localhost:3000 link it prints.

Run setup again any time to change the name or the server folder. It never touches the records, or a `createTickets.ps1` that's already in the server folder.

### Updating a location

Close the program, then in its folder:

```
git pull
```

Run `setup.ps1` again (press Enter to keep each answer) to update the modules, then start the program. The records, `config.json` and the tickets waiting to be sent are never in git, so a pull never touches them. `createTickets.ps1` on the server is never replaced: if the update changed it, replace the server's copy with the new one by hand and fill in `$ServerFolder` again.

### Upgrading from the first version

The database is unchanged, so the old records carry straight over: after setup, copy the old `checkouts.db` into the program's folder before starting the program. (The one exception: if the `daily` table's note column is called `notes`, the program renames it `note` to match `master_log`, keeping the notes in it.)

The first version kept its files on the share in `\\jus00adc1140\library\Scripts\equipment_checkout_v2\`. Either:

- **Use that folder as the location's server folder** (only one location can). The tickets already in its `ticketList.json` are kept, the Excel copy's two record sheets are rebuilt (any other sheets are kept), and the new `createTickets.ps1` writes `tickets.txt` in the same format. Delete the old `createTickets.ps1` there before running setup, so setup puts the new one in its place, then fill in its `$ServerFolder`.
- **Or use a new folder.** First turn any tickets left in the old `ticketList.json` into tickets with the old `createTickets.ps1`.

The old version was opened as `index.html` from a folder. The new one is opened at **http://localhost:3000**; `start.cmd` opens it for you.

## Daily use

Double-click **`start.cmd`** in the program's folder. It starts the program and opens http://localhost:3000. Keep its window open while the program is in use; closing the window stops it. Or run `npm start` in the program's folder (type `cmd` in the folder's address bar in File Explorer, press Enter, then type `npm start`), then Ctrl+click the http://localhost:3000 link it prints.

- **Checkout page** (`/`): check items out (customer, asset, location), and search and return the ones that are out. The items out are listed newest first, each card showing the customer's name with the asset, location and time below it. The asset can be anything; it's saved in capitals, and a `CSD` on the end is removed. **Return** asks to confirm first, showing the item, since a return can't be undone: Cancel, Escape or clicking outside the box leaves it checked out.
- **Admin page** (`/admin.html`): everything checked out, the full history, today's numbers, and how the Excel file and ticket list on the server are doing.
  - **Tables** show 50 rows a page, with Prev and Next below them. The filter and sorting cover every row, not just the page shown. Sorting ignores capitals and puts numbers in order (`OPS-9` before `OPS-10`).
  - **Notes:** click the Note cell of any item, checked out or returned, to add or change its note (e.g. `charger included`, `screen cracked`). Enter or clicking elsewhere saves it, Escape cancels, and clearing the text removes it. A note on a checked-out item goes into the history when it's returned. Notes are in the Excel copy, but not in tickets.
  - **Save Excel** writes the Excel copy to the server now.
  - **Download Excel** saves a copy to the browser's downloads folder.
  - **Recreate tickets.txt** writes `tickets.txt` on the server again for any dates (see [Making tickets.txt again](#making-ticketstxt-again)).

Only this computer can use the program. It doesn't answer other computers, and other websites open in the browser can't use it.

## The files on the server

When the server can't be reached, nothing is lost: checkouts and returns carry on as normal, and the program keeps trying (after 2, 5, 10, 30, then every 60 seconds) until the server is back. The admin page shows what's waiting, and why.

### Excel copy (`checkouts.xlsx`)

After every checkout and return, and when the program starts, the program rebuilds the **Daily Checkouts** and **Master Log** sheets from the database. Times show as real Excel dates in this computer's local time. The header row is frozen and has filters.

- **The file is open in Excel, or the server is down:** the save is retried by itself until it works. Because the sheets are rebuilt from the whole database each time, the next save that works brings the file fully up to date. The admin page shows when it last saved, or what's wrong.
- **Other sheets in the workbook:** kept, along with their tab order. ExcelJS can't keep charts or pivot tables, so keep those in a separate workbook that links to this one.
- **Don't rename the Daily Checkouts or Master Log tabs**, not even to change their capitals. The program finds them by name:
  - A renamed tab is left as it is, no longer updated, and a new one is added.
  - A tab with the same name in different capitals (e.g. `master log`) stops the Excel copy being saved at all, because Excel counts it as the same name. The admin page shows `Worksheet name already exists: Master Log`. Rename the tab back exactly, or delete it, and the next save works.
- **The file can't be read** (server down, no permission): it's never overwritten; the save just waits.
- **The file isn't a workbook at all** (damaged): it's renamed to `checkouts-unreadable-<date>.xlsx`, so nothing in it is lost, and a new one is started.

### Ticket list (`ticketList.json`)

Every return adds a ticket:

```json
{ "asset": "OPS-1234", "checkout": "2026-11-17T14:00:00.000Z", "return": "2026-11-17T19:05:00.000Z",
  "user": "Jane Doe", "location": "Courtroom 3", "rso": "", "status": "Returned", "id": "…" }
```

Each ticket is saved on the computer first (`pending-tickets.json`) and then added to the list on the server. If the list can't be changed yet (the server is down, or `createTickets.ps1` is using it), tickets wait safely, even through a restart. If `ticketList.json` isn't valid JSON (e.g. after editing it by hand), it's never overwritten: the admin page says so, and the tickets are added once it's fixed (or emptied to `[]`).

### Making tickets (`createTickets.ps1`)

Scripts can't be run from the server, so RSOs copy `createTickets.ps1` from the location's server folder to their own computer (e.g. the desktop), then right-click the copy and choose **Run with PowerShell**. It reads `ticketList.json` from the server folder written in `$ServerFolder` at its top, asks to confirm, asks for their name, and writes every ticket to `tickets.txt` next to the copy on their computer, in the same format as before, then empties the list on the server. Make sure the tickets in the old `tickets.txt` have been filed first.

If `$ServerFolder` hasn't been filled in, or the folder can't be reached, it says so and changes nothing.

```
Please assign ticket to JC -> MAG DISTRIBUTED SUPPORT -> JUS MAG CS RSO TORONTO -> <RSO name>.
Machine Name: OPS-1234
Courtroom: Courtroom 3
DESCRIPTION: Client Jane Doe requested equipment at 2026-11-17 9:00 AM
Resolution: Equipment returned at 2026-11-17 2:05 PM
```

Times are local, and the same on every PowerShell version. The program and the script take turns with the list using a lock file (`ticketList.json.lock`, there only for the moment either one is changing the list), so a return made while the script runs is never lost. A lock left over from a crash is cleared after 2 minutes.

`setup.ps1` copies `createTickets.ps1` to the server folder only if it isn't there, and the program never touches it, so the filled-in `$ServerFolder` is kept. To change the script, change it in the repository, then replace the server's copy by hand and fill in `$ServerFolder` again. RSOs who kept a copy on their computer should copy the new one.

### Making tickets.txt again

If tickets were lost (e.g. the network share was lost, or `tickets.txt` was overwritten before they were filed), make them again from the records on the admin page, under **Recreate tickets.txt**:

1. Pick the **Start date** and **End date** (both start as today). Every item returned from the start of the start date to the end of the end date gets a ticket, oldest first.
2. Enter the **RSO name** the tickets are assigned to.
3. Click **Make tickets.txt**. It asks to confirm, since it replaces the `tickets.txt` in the server folder.

The tickets are in exactly the same format as `createTickets.ps1` makes. If no items were returned in those dates, `tickets.txt` is left as it was. The ticket list (`ticketList.json`) isn't changed, so tickets still in it come out again the next time `createTickets.ps1` runs: don't file those twice.

## Settings (`config.json`)

`setup.ps1` writes `config.json` in the program's folder:

```json
{
    "location": "46 Water Street",
    "serverFolder": "\\\\jus00adc1140\\RSO_ComputerCheckouts\\46-water-street"
}
```

- `location` is shown at the top of the pages.
- `serverFolder` is where the Excel copy and ticket list go, and where setup puts `createTickets.ps1`. In JSON, each `\` is written `\\`.

Without `serverFolder` (or without `config.json`) the program still runs, but keeps the Excel copy and ticket list in its own folder; the window says so when it starts. That's handy for trying the program out.

## Utilities

- **`npm run clear-db`**: VERY DANGEROUS. Deletes every record, both checked out and history. Stop the program first. It saves a copy as `checkouts-before-clear-<date>.db`, and only goes ahead if you type `CLEAR`.

## For developers

For a full walkthrough of how the program works, with the key code, the workflows and the rules that keep records and tickets safe, see **`dev_readme.pdf`**.

```
server.js            starts the program (reads config.json, opens the database, listens on 127.0.0.1:3000)
lib/app.js           the web server: pages, API, security checks
lib/database.js      checkouts.db (the tables are exactly the first version's)
lib/excel.js         the Excel copy
lib/tickets.js       the ticket list and its local queue
lib/background.js    retries writes to the server folder until they work
lib/files.js         safe file writes and the lock file
lib/config.js        reads config.json
public/              the two pages (plain HTML, CSS and JavaScript modules)
setup.ps1            sets up a location, and copies createTickets.ps1 to the server folder once
createTickets.ps1    RSOs run a copy of it on their computers
scripts/clear-db.js
test/                tests (node:test)
```

The only dependency is [ExcelJS](https://github.com/exceljs/exceljs). The database is Node's built-in `node:sqlite`, and the server is Node's built-in `http`. `package.json` pins patched versions of a few of ExcelJS's own dependencies (`overrides`); `npm audit` should report 0 vulnerabilities.

Run the tests with `npm test`. The browser tests use Chrome, Chromium or Edge if one is installed, and are skipped otherwise.

To try the program, run `npm start` in the repository without a `config.json`. It keeps everything in the repository folder (git ignores the records, the Excel file and the ticket list).

### API

All replies are JSON (except the download). Changes must be sent as JSON from the program's own pages.

| Method | Path | What it does |
|---|---|---|
| GET | `/api/checkouts` | Items checked out now, most recently checked out first |
| POST | `/api/checkouts` | Check out `{ name, asset, location }` |
| POST | `/api/checkouts/:id/return` | Return an item: moves it to the history and adds a ticket |
| POST | `/api/checkouts/:id/note` | Set `{ note }` on an item, checked out or returned (`""` removes it) |
| GET | `/api/history` | Every returned item, most recent first |
| GET | `/api/status` | The location, the server folder, and how the Excel copy and ticket list are doing |
| POST | `/api/excel/save` | Write the Excel copy now |
| POST | `/api/tickets/recreate` | Write `tickets.txt` in the server folder for every item returned `{ start, end }` (`YYYY-MM-DD`, both days included), assigned to `{ rso }` |
| GET | `/api/export` | Download the records as an Excel file |
