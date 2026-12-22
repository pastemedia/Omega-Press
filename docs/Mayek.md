# Mayek AI and Voice in Folio Press Pro 7.0

Open **Mayek AI → Packages**. Pick **Download** on a connected PC or use **Import** to install files transferred by USB. The editor works without packages. No model or third-party speech application is included in the installer.

| Install for | Official file | Size |
|---|---|---|
| Script conversion and translation checks | [Mayek.html](https://github.com/pastemedia/Manipuri-AI/releases/download/v0.3.0-beta.6/Mayek.html) | 907 KiB |
| English to Manipuri, together with Mayek.html | [model.bin](https://github.com/pastemedia/Manipuri-AI/releases/download/v0.3.0-beta.6/model.bin) | 154 MiB |
| Dictation, interview transcription, narration and script conversion | [MayekVoice-AI-v0.5.0-Portable.zip](https://github.com/pastemedia/Mayek-Voice-AI/releases/download/v0.5.0/MayekVoice-AI-v0.5.0-Portable.zip) | 644 MiB |

Import the complete ZIP without extracting it. Folio reads selected speech components and does not launch the portable executable. Allow at least 2 GB of free space during installation, plus room for recordings and WAV exports. A different release will fail verification. The installed packages live under mayek65 in your user profile. Use **Remove packages** to clear them.

## Prepare a story

1. Select an unlocked Unicode article or highlight a passage in **Edit story**. Click **Mayek AI**. With no selection the whole story opens. You can also start without a frame, paste plain text and send the result to the review queue.
2. Choose English translation with Meetei Mayek or Bengali script output, transliteration between the two scripts, or phonetic Latin input. Compare the two columns. Selection inside the source column limits processing to that passage.
3. Run **Check copy and grammar**. Folio uses the issue dictionary and rules. English translation can also use MayekScript checks such as missing numbers. These checks cannot establish accuracy. Have a fluent editor verify names, places, quotations, dates and figures.
4. Edit the result. **Remember correction** stores the exact source, task and approved result locally. **Dictionary** applies case-sensitive whole words or phrases to new results and narration. Use **Forget** to remove entries. This is reusable editorial memory without model retraining. Avoid saving confidential passages. Memory persists across issues and package removal.
5. Choose **Use in story draft**, inspect the font and fit, then **Apply text**. Save the issue. Legacy SHREE and Ratha copy needs a separately verified Unicode conversion first.

## Produce another edition

Apply your story edits first. Disconnect sharing. In **Edition**, select the destination script and prepare a draft. Inspect the conversion and overflow counts, then open the new tab. Matching Unicode stories, eligible tables and masters reflow using the new font. Converted frames lose inline character styles. Geometry stays fixed. Check all headings, jumps, tables, ads and overset stories. The queue and booking data keep their original text. Save under a new name and run preflight again.

## Work with speech

Obtain permission to record and publish. Enable microphone access for desktop apps in Windows Privacy settings. Under **Voice**, record and stop, or import a supported audio file of up to 30 minutes and 128 MB. Try PCM WAV if a codec fails. Transcripts append to the editable result. Compare with the recording, especially near flagged times. Expect punctuation errors and possible omissions across chunk boundaries. Speakers are not identified.

For a listening proof use **Narrate** with up to 3,000 characters of Manipuri. It reads the result or the source when the result is empty. Select one of two built-in voices and save the WAV after listening. Voice cloning is excluded.

**Edition → Generate audio issue** creates numbered WAV tracks and Issue.m3u8 in a new folder. Tracks follow page order and then vertical and horizontal position. Long articles split across tracks. Review the playlist for captions, English text and unintended material. Cancelled exports can leave completed tracks behind.

## Privacy, rights and testing

Package downloads contact GitHub. The separate language window processes text and speech locally with external network requests blocked. Saved stories are still subject to your normal newsroom sharing and backup settings. Protect exported files and the Windows profile.

Review [Mayek AI](https://github.com/pastemedia/Manipuri-AI/tree/v0.3.0-beta.6) and [Mayek Voice](https://github.com/pastemedia/Mayek-Voice-AI/tree/v0.5.0) notices, including model, data and speaker permissions, before commercial use or redistribution. The Folio license does not grant these rights.

Folio verifies these SHA-256 values during installation.

```
7f545601d02564f9464df2d113e8da00c60b3caba96a1a348c5ada25937947ff  Mayek.html
5cfb3a343faab76905156b886b3644d2d40a808230d25a9152cc2c92e4fb3ac8  model.bin
ae192a7f7ba8de75386b371b6784787d12ffcd35f727fa9c56b7de21dc7a348a  MayekVoice-AI-v0.5.0-Portable.zip
```

After building, run `node mayek-test.cjs` for the editor smoke test. For optional real engine tests, put the three verified files in build/pack65 and name the ZIP voice.zip. Run `node engine-test.cjs` with the desktop test runtime. Each test uses a fresh profile. The optional test uses a simulated microphone and synthetic narration.
