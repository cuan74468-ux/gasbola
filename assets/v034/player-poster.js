'use strict';

window.GBPlayerPoster = (() => {
  const width = 1080, height = 1350;
  const labels = ['Main', 'Gol', 'Assist', 'Save', 'Own goal', 'MOTM'];

  async function portrait(jpeg) {
    if (!jpeg || jpeg.length > 53336 || !/^[A-Za-z0-9+/]+={0,2}$/.test(jpeg)) return null;
    const photo = new Image();
    photo.src = 'data:image/jpeg;base64,' + jpeg;
    try {
      await photo.decode();
      return photo;
    } catch {
      return null;
    }
  }

  function fittedText(ctx, text, x, y, maxWidth, size, weight, color) {
    ctx.fillStyle = color;
    ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
    while (size > 24 && ctx.measureText(text).width > maxWidth) {
      ctx.font = weight + ' ' + (--size) + 'px system-ui, sans-serif';
    }
    ctx.fillText(text, x, y, maxWidth);
  }

  async function render(player, jpeg) {
    const photo = await portrait(jpeg);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext('2d');
    const dark = '#11372f', green = '#d4f290', paper = '#f4f3e9';
    g.fillStyle = dark;
    g.fillRect(0, 0, width, height);
    g.fillStyle = green;
    g.fillRect(56, 52, 12, 44);
    fittedText(g, 'GASBOLA', 86, 90, 450, 48, 850, paper);
    g.textAlign = 'right';
    fittedText(g, 'KARTU PEMAIN', 1024, 86, 420, 28, 650, green);

    // Portrait and initials occupy the same frame, with room below for club context.
    const left = 56, top = 132, frameWidth = 968, frameHeight = 600;
    const background = g.createLinearGradient(left, top, width, top + frameHeight);
    background.addColorStop(0, '#275c47');
    background.addColorStop(1, '#123b34');
    g.fillStyle = background;
    g.fillRect(left, top, frameWidth, frameHeight);
    g.save();
    g.beginPath();
    g.rect(left, top, frameWidth, frameHeight);
    g.clip();
    g.strokeStyle = '#89ad74';
    g.lineWidth = 3;
    g.strokeRect(90, 170, 900, 524);
    g.beginPath();
    g.moveTo(90, 432);
    g.lineTo(990, 432);
    g.stroke();
    g.beginPath();
    g.arc(540, 432, 212, 0, Math.PI * 2);
    g.fillStyle = '#193f32';
    g.fill();
    g.strokeStyle = green;
    g.lineWidth = 6;
    g.stroke();
    g.clip();
    if (photo) {
      const side = Math.min(photo.naturalWidth, photo.naturalHeight);
      g.drawImage(photo, (photo.naturalWidth-side)/2, (photo.naturalHeight-side)/2, side, side, 328, 220, 424, 424);
    } else {
      const initials = player.name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      fittedText(g, initials || 'GB', 540, 425, 340, 162, 800, green);
    }
    g.restore();

    g.textAlign = 'left';
    fittedText(g, player.name, 56, 840, 968, 88, 850, paper);
    fittedText(g, player.identity, 58, 906, 964, 40, 600, green);
    fittedText(g, player.scope, 58, 966, 964, 38, 500, paper);
    g.fillStyle = paper;
    g.fillRect(0, 1008, width, height-1008);
    for (let i = 0; i < labels.length; i++) {
      const x = 56 + (i % 3) * 330;
      const y = 1043 + Math.floor(i / 3) * 121;
      fittedText(g, labels[i].toUpperCase(), x, y + 21, 300, 25, 650, '#426556');
      fittedText(g, String(player.stats[i]), x, y + 83, 300, 60, 800, dark);
    }
    g.fillStyle = '#becabe';
    g.fillRect(56, 1280, 968, 2);
    fittedText(g, 'Statistik dari pertandingan yang selesai', 56, 1322, 968, 25, 500, dark);
    return canvas.toDataURL('image/jpeg', 0.93);
  }

  function description(player) {
    return [player.name, player.identity, player.scope, ...labels.map((label, i) => label + ' ' + player.stats[i])].filter(Boolean).join(' · ');
  }

  return {render, description};
})();
