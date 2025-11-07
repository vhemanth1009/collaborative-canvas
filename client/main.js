
document.addEventListener('DOMContentLoaded', ()=>{
  window.WS.connect();

  const canvasEl = document.getElementById('mainCanvas');
  const cursorsEl = document.getElementById('cursors');
  const app = new CanvasApp(canvasEl, cursorsEl);

  document.getElementById('tool').addEventListener('change', (e)=>{ app.tool = e.target.value; });
  document.getElementById('color').addEventListener('change', (e)=>{ app.color = e.target.value; });
  document.getElementById('size').addEventListener('input', (e)=>{ app.size = parseInt(e.target.value,10); });

  const userCountEl = document.getElementById('userCount');

  document.getElementById('undo').addEventListener('click', ()=>{
    window.WS.emit('undo');
  });
  document.getElementById('redo').addEventListener('click', ()=>{
    window.WS.emit('redo');
  });

  window.WS.on('initState', (state)=>{
    app.strokes = state.strokes || [];
    app.redraw();
    userCountEl.textContent = state.userCount || 1;
  });

  window.WS.on('stroke.applied', (stroke)=>{
    app.applyStroke(stroke);
  });

  window.WS.on('stroke.partial', (payload)=>{
    const preview = {
      id: 'preview-' + payload.tempId,
      owner: payload.owner,
      tool: payload.tool,
      color: payload.color,
      size: payload.size,
      points: payload.points
    };
    app.redraw();
    app._drawStroke(app.ctx, preview);
  });

  window.WS.on('stroke.commit', (stroke)=>{
    app.applyStroke(stroke);
  });

  window.WS.on('remove', ({id})=>{
    app.applyRemove(id);
  });

  window.WS.on('cursor', ({clientId, pos})=>{
    app.updateRemoteCursor(clientId, pos);
  });

  window.WS.on('userCount', (n)=>{ userCountEl.textContent = n; });

  window.WS.on('client.disconnect', (clientId)=>{
    app.removeRemoteCursor(clientId);
  });

});
