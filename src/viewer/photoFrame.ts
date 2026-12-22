/** Encuadre calibrado con la posición real de la cámara, común a todas las vistas (python/teselas.py). En grados. */
export const photoFrame = { haov: 191, vaov: 95.5, vOffset: 7.69 };

export const photoEdges = {
  yaw: photoFrame.haov / 2,
  bottom: photoFrame.vOffset - photoFrame.vaov / 2,
  top: photoFrame.vOffset + photoFrame.vaov / 2,
};

/** Campo de visión horizontal, de lo más cerca a lo más lejos. */
export const zoomRange = { min: 2.5, max: 120 };

/** En pantallas verticales manda la altura: más allá de este campo vertical la imagen se deforma sin enseñar nada nuevo. */
export const maxVerticalFov = 115;

/** Acimut verdadero del centro de la foto: el mismo que usa el museo (camara_google_earth.json). */
export const centerAzimuth = 54.43;
