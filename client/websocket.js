const WS = (function(){
  let socket = null;

  function connect() {
    socket = io(); 

    socket.on('connect', () => {
      console.log('connected to server', socket.id);
    });

    socket.on('disconnect', () => {
      console.log('disconnected from server');
    });
  }

  function on(ev, cb){
    socket && socket.on(ev, cb);
  }

  function emit(ev, data){
    socket && socket.emit(ev, data);
  }

  function id(){ return socket ? socket.id : null }

  return { connect, on, emit, id };
})();

window.WS = WS;
