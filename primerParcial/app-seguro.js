console.log("version insegura cargada");

document.getElementById('formulario').addEventListener('submit', function(e) {
    e.preventDefault(); 
    const entrada = document.getElementById('comentario').value;
    const resultado = document.getElementById('resultado');
    //resultado.innerHTML="<p>"+entrada+"</p>";

    const parrafo = document.createElement('p');
    parrafo.textContent = entrada;

    resultado.innerHTML = '';
    resultado.appendChild(parrafo);

});