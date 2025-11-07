
class CanvasApp {
  constructor(canvasEl, cursorsEl) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.cursorsEl = cursorsEl;

    this.strokes = []; 
    this.localStroke = null; 

    this.redoStack = [];

    this._setupResize();
    this._attachInputHandlers();

    this.tool = 'brush';
    this.color = '#000000';
    this.size = 4;

    this.isDrawing = false;

    this.batchInterval = 50; 
    this._pendingPoints = [];
    this._batchTimer = null;

    this.remoteCursors = {};

    this._attachToolUI();
  }

  _attachToolUI() {
    const brushBtn = document.getElementById('brushTool');
    const eraserBtn = document.getElementById('eraserTool');
    const colorSel = document.getElementById('color');
    const sizeSel = document.getElementById('size');

    if (brushBtn) {
      brushBtn.addEventListener('click', () => {
        this.tool = 'brush';
        brushBtn.classList.add('active');
        eraserBtn.classList.remove('active');
      });
    }

    if (eraserBtn) {
      eraserBtn.addEventListener('click', () => {
        this.tool = 'eraser';
        eraserBtn.classList.add('active');
        brushBtn.classList.remove('active');
      });
    }

    if (colorSel) {
      colorSel.addEventListener('change', (e) => {
        this.color = e.target.value;
      });
    }

    if (sizeSel) {
      sizeSel.addEventListener('input', (e) => {
        this.size = parseInt(e.target.value, 10);
      });
    }
  }

  _setupResize(){
    const resize = ()=>{
      const w = this.canvas.clientWidth;
      const h = this.canvas.clientHeight;
      const dpr = window.devicePixelRatio || 1;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.ctx.setTransform(dpr,0,0,dpr,0,0);
      this.redraw();
    };
    window.addEventListener('resize', resize);
    resize();
  }

  _attachInputHandlers(){
    const getPos = (e)=>{
      const rect = this.canvas.getBoundingClientRect();
      if (e.touches && e.touches[0]) {
        return {x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top};
      }
      return {x: e.clientX - rect.left, y: e.clientY - rect.top};
    };

    const start = (e)=>{
      e.preventDefault();
      this.isDrawing = true;
      const p = getPos(e);
      this.localStroke = {
        id: null,
        owner: null,
        tool: this.tool,      
        color: this.color,
        size: this.size,
        points: [p],
        ts: Date.now()
      };
      this._pendingPoints.push(p);
      this._startBatch();
      this.drawPointPreview(p, true);
      this.emitCursor(p);
    };

    const move = (e)=>{
      const p = getPos(e);
      this.emitCursor(p);
      if (!this.isDrawing) return;
      this.localStroke.points.push(p);
      this._pendingPoints.push(p);
      this.drawPointPreview(p, false);
    };

    const stop = (e)=>{
      if (!this.isDrawing) return;
      this.isDrawing = false;
      this._stopBatch(true);
      this.localStroke = null;
    };

    this.canvas.addEventListener('mousedown', start);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', stop);

    this.canvas.addEventListener('touchstart', start, {passive:false});
    window.addEventListener('touchmove', move, {passive:false});
    window.addEventListener('touchend', stop);
  }

  drawPointPreview(p, isStart){
    this.redraw();
    if (!this.localStroke) return;
    const s = this.localStroke;
    this._drawStroke(this.ctx, s);
  }

  _startBatch(){
    if (this._batchTimer) return;
    this._batchTimer = setInterval(()=>{
      if (this._pendingPoints.length === 0) return;
      const points = this._pendingPoints.splice(0, this._pendingPoints.length);
      if (this.localStroke) {
        const payload = {
          tempId: this.localStroke.ts + '-' + Math.random().toString(36).slice(2,8),
          tool: this.localStroke.tool,
          color: this.localStroke.color,
          size: this.localStroke.size,
          points
        };
        window.WS.emit('stroke.partial', payload);
      }
    }, this.batchInterval);
  }

  _stopBatch(isFinal){
    if (this._batchTimer) {
      clearInterval(this._batchTimer);
      this._batchTimer = null;
    }
    if (isFinal && this.localStroke) {
      const payload = {
        tempId: this.localStroke.ts + '-' + Math.random().toString(36).slice(2,8),
        tool: this.localStroke.tool,
        color: this.localStroke.color,
        size: this.localStroke.size,
        points: this.localStroke.points
      };
      window.WS.emit('stroke.commit', payload);
    }
    this._pendingPoints = [];
  }

  emitCursor(p){
    window.WS.emit('cursor', {x: p.x, y: p.y});
  }

  applyStroke(stroke){
    this.strokes.push(stroke);
    this.redrawIncremental(stroke);
  }

  applyRemove(strokeId){
    const idx = this.strokes.findIndex(s=>s.id === strokeId);
    if (idx !== -1) {
      this.strokes.splice(idx,1);
      this.redraw();
    }
  }

  redraw(){
    const ctx = this.ctx;
    ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
    for (const s of this.strokes) {
      this._drawStroke(ctx, s);
    }
  }

  redrawIncremental(stroke){
    this._drawStroke(this.ctx, stroke);
  }

  _drawStroke(ctx, s){
    if (!s.points || s.points.length === 0) return;
    ctx.save();

    if (s.tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = s.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    }

    ctx.beginPath();
    const pts = s.points;
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i=1;i<pts.length;i++){
      const midx = (pts[i-1].x + pts[i].x)/2;
      const midy = (pts[i-1].y + pts[i].y)/2;
      ctx.quadraticCurveTo(pts[i-1].x, pts[i-1].y, midx, midy);
    }
    ctx.lineTo(pts[pts.length-1].x, pts[pts.length-1].y);
    ctx.stroke();
    ctx.restore();
  }

  updateRemoteCursor(clientId, data){
    let el = this.remoteCursors[clientId];
    if (!el) {
      el = document.createElement('div');
      el.className = 'cursor';
      el.style.position = 'absolute';
      this.cursorsEl.appendChild(el);
      this.remoteCursors[clientId] = el;
    }
    el.style.left = (data.x) + 'px';
    el.style.top = (data.y) + 'px';
    el.textContent = data.name || clientId.slice(0,4);
  }

  removeRemoteCursor(clientId){
    const el = this.remoteCursors[clientId];
    if (el) { el.remove(); delete this.remoteCursors[clientId]; }
  }
}

window.CanvasApp = CanvasApp;
