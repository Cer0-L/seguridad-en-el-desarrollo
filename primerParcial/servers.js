const express = require("express");
const app = express();

// Middleware para que el servidor entienda datos en formato JSON
app.use(express.json());

let alumnos = [];

// ENDPOINT MÁS SEGURO: valida que los datos sean coherentes
app.post("/alumnos", (req, res) => {
    const { nombre, edad, promedio } = req.body;

    // Validación de nombre: debe ser texto y tener al menos 2 caracteres
    if (typeof nombre !== "string" || nombre.trim().length < 2) {
        return res.status(400).json({ error: "Nombre inválido" });
    }

    // Validación de edad: debe ser un número entero entre 15 y 80
    if (!Number.isInteger(edad) || edad < 15 || edad > 80) {
        return res.status(400).json({ error: "Edad inválida" });
    }

    // Validación de promedio: debe ser un número entre 0 y 10
    if (typeof promedio !== "number" || promedio < 0 || promedio > 10) {
        return res.status(400).json({ error: "Promedio inválido (0 a 10)" });
    }

    // Si todo está bien, se crea el objeto y se guarda
    const alumno = { 
        id: Date.now(), 
        nombre: nombre.trim(), 
        edad, 
        promedio 
    };

    alumnos.push(alumno);
    res.json({ ok: true, guardado: alumno });
});

// Endpoint para consultar la lista de alumnos
app.get("/alumnos", (req, res) => {
    res.json(alumnos);
});

// Configuración del puerto
app.listen(3000, () => {
    console.log("Servidor en http://localhost:3000");
});