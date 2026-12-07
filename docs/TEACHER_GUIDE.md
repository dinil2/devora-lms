# Teacher Guide — Uploading Unlisted YouTube Videos for Devora LMS

Devora LMS plays your recorded classes directly from YouTube inside a locked-down player — so you pay **Rs. 0** for video storage while preventing casual link copying and sharing.

---

## Step 1: Upload Your Lesson to YouTube Studio

1. Open [YouTube Studio](https://studio.youtube.com) and click **Create → Upload videos**.
2. Select your recorded class video (MP4 / MOV).
3. On the **Visibility** step:
   - Select **Unlisted** (NOT *Public* and NOT *Private*).
   - **Important:** *Private* videos will NOT play for students.
   - **Important:** Do **NOT** add the video to any Public playlist.
4. Click **Save** and copy the video link (any format works: `https://youtu.be/...`, `https://www.youtube.com/watch?v=...`, or the YouTube Studio link).

---

## Step 2: Paste the Link in Devora LMS

1. Sign in to your classroom admin dashboard (`/t/<your-slug>/admin`).
2. Go to **Courses → Manage Lessons → Add Lesson**.
3. Paste the YouTube link into the **YouTube Link (Unlisted)** box.
4. Devora LMS automatically extracts and verifies the 11-character video ID and shows a thumbnail preview.
5. Attach any PDF notes or past papers, choose a publish schedule if needed, and click **Save Lesson**.

---

## What Happens Automatically for Your Students

- The YouTube video ID is stored in a private database table that students cannot query.
- Students cannot right-click, copy the link, or tap "Watch on YouTube" / "Share".
- Each student's **name and last 4 phone digits** drift across the video as a moving watermark.
- Only **one active login** is allowed per student account — sharing a password signs out the first phone.
- If you enable **Monthly Fee Lock** under **Branding & Settings**, unpaid students cannot unlock that month's lessons until you approve their bank deposit slip.
