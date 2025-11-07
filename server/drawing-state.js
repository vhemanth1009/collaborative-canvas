
function exportState(strokes){
  return JSON.stringify({ strokes });
}

function importState(serialized){
  try{
    const obj = JSON.parse(serialized);
    return obj.strokes || [];
  }catch(e){
    return [];
  }
}

module.exports = { exportState, importState };
