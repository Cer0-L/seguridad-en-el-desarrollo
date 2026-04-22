// selección elementos
const input = document.getElementById('inputNombre');
const boton = document.getElementById('btnEnviar');
const mensaje = document.getElementById('mensajeBienvenida');

// función
function saludar() {
    // nombre de usuario
    const nombre = input.value;

    // ejecuta si no está vacío
    if (nombre !== "") {
        mensaje.textContent = "¡Hola, " + nombre + "!";
        input.value = ""; // Vacia el cuadro
    }
}

// EVENTOS 

// Clic en el botón
boton.addEventListener('click', () => {
    saludar();
});

// Tecla Enter
input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        saludar();
    }
});

// cursor encima (Pone letras rojas)
mensaje.addEventListener('mouseover', () => {
    mensaje.classList.add('text-danger');
});

// Ratón fuera (Quita letras rojas)
mensaje.addEventListener('mouseout', () => {
    mensaje.classList.remove('text-danger');
});