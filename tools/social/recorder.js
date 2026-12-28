// Frame recorder using Chrome DevTools Protocol screencast.
// More reliable here than Playwright's recordVideo, and it gives exact
// per-frame timestamps so the encode keeps real-time pacing.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

class Recorder {
  constructor(page, ctx, dir) {
    this.page = page; this.ctx = ctx; this.dir = dir;
    this.frames = []; this.n = 0; this.cdp = null; this.pending = [];
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
  }

  async start() {
    this.cdp = await this.ctx.newCDPSession(this.page);
    this.cdp.on('Page.screencastFrame', ev => {
      const file = path.join(this.dir, `f${String(this.n++).padStart(6, '0')}.jpg`);
      this.pending.push(fs.promises.writeFile(file, Buffer.from(ev.data, 'base64')));
      this.frames.push({ file, t: ev.metadata.timestamp });
      this.cdp.send('Page.screencastFrameAck', { sessionId: ev.sessionId }).catch(() => {});
    });
    await this.cdp.send('Page.startScreencast', {
      format: 'jpeg', quality: 92, maxWidth: 1080, maxHeight: 1920, everyNthFrame: 1,
    });
  }

  async stop() {
    try { await this.cdp.send('Page.stopScreencast'); } catch (e) {}
    await Promise.all(this.pending);
  }

  // Encode to MP4 honouring the real capture timestamps, then pad/scale to 1080x1920.
  encode(outPath, fps = 30) {
    if (this.frames.length < 2) throw new Error('no frames captured');
    const base = this.frames[0].t;
    const lines = [];
    for (let i = 0; i < this.frames.length; i++) {
      const cur = this.frames[i];
      const next = this.frames[i + 1];
      const dur = next ? Math.max(0.001, next.t - cur.t) : 1 / fps;
      lines.push(`file '${cur.file}'`);
      lines.push(`duration ${dur.toFixed(5)}`);
    }
    lines.push(`file '${this.frames[this.frames.length - 1].file}'`);
    const listFile = path.join(this.dir, 'frames.txt');
    fs.writeFileSync(listFile, lines.join('\n'));

    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    execFileSync('ffmpeg', [
      '-y', '-v', 'error',
      '-f', 'concat', '-safe', '0', '-i', listFile,
      '-vf', `scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0xfef9f0,fps=${fps},format=yuv420p`,
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
      '-movflags', '+faststart',
      outPath,
    ], { stdio: 'pipe' });

    const sec = this.frames[this.frames.length - 1].t - base;
    return { out: outPath, frames: this.frames.length, seconds: sec.toFixed(1) };
  }
}

module.exports = { Recorder };
