
class Room {
  constructor(name){
    this.name = name;
    this.clients = new Set();
    this.strokes = []; 
    this.undoStack = []; 
  }

  addClient(socket){
    socket.join(this.name);
    this.clients.add(socket.id);
  }

  removeClient(socket){
    socket.leave(this.name);
    this.clients.delete(socket.id);
  }

  countClients(){ return this.clients.size }

  getStrokes(){ return this.strokes }

  commitStroke(payload){
    const id = 's-' + Date.now() + '-' + Math.random().toString(36).slice(2,8);
    const stroke = Object.assign({ id, ts: Date.now() }, payload);
    this.strokes.push(stroke);
    this.undoStack = [];
    return stroke;
  }

  undo(){
    if (this.strokes.length === 0) return null;
    const s = this.strokes.pop();
    this.undoStack.push(s);
    return s;
  }

  redo(){
    if (this.undoStack.length === 0) return null;
    const s = this.undoStack.pop();
    this.strokes.push(s);
    return s;
  }
}

module.exports = class RoomManager {
  constructor(){
    this.defaultRoom = new Room('main');
  }

  getDefaultRoom(){ return this.defaultRoom }
}
