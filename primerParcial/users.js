async function obtenerUsuarios() {
    const url = "https://jsonplaceholder.typicode.com/users";

    const response = await fetch(url);

    const usuarios = await response.json();

    console.table(usuarios);
}

obtenerUsuarios();