const bcrypt = require('bcrypt');
const mysql = require('mysql2/promise');

async function createUser() {
    const connection = await mysql.createConnection({
        host: 'localhost',
        user:'root',
        password: '',
        database: 'farmacia'
    });

    const password='pau123';
    const hashedPassword = await bcrypt.hash(password, 10);

    await connection.execute(
        'INSERT INTO usuarios (usuario, password, rol) VALUES (?, ?, ?)',
        ['pau', hashedPassword, 'consulta']
    );
    //admin-admin123
    //pau-pau123

    console.log('Usuario creado con contraseña hasheada:');
    process.exit();
}

createUser();