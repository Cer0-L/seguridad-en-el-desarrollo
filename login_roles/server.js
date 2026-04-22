const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const connection = require('./db');
const path = require('path');
const multer = require('multer');
const fs = require('fs');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'esto-es-una-contraseña-segura';

const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({ dest: uploadDir });

//////////////////////////////////////////////////////
const rateLimit = require('express-rate-limit');

// limitador para el Login (Fuerza Bruta)
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos de bloqueo
    max: 5, // Límite de 5 intentos por IP
    message: { error: "Demasiados intentos fallidos. Intenta de nuevo en 15 minutos." },
    standardHeaders: true, 
    legacyHeaders: false,
});

// limitador para el Registro (Spam)
const registroLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hora
    max: 3, // Máximo 3 cuentas creadas por IP cada hora
    message: { error: "Has creado demasiadas cuentas. Intenta más tarde." }
});
/////////////////////////////////////////////////////

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'frontend')));
app.use('/uploads', express.static(uploadDir));

// Middleware auth
function auth(req, res, next) {
    let token = null;

    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
        token = header.split(' ')[1];
    }

    if (!token && req.body && req.body.token) {
        token = req.body.token;
    }

    if (!token && req.query && req.query.token) {
        token = req.query.token;
    }

    if (!token) {
        return res.status(401).json({ error: 'No autorizado' });
    }

    try {
        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch (error) {
        return res.status(401).json({ error: 'Token inválido' });
    }
}

function requireRole(role) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'No autenticado' });
        }

        if (req.user.rol !== role) {
            return res.status(403).json({ error: 'No autorizado' });
        }

        next();
    };
}

// LOGIN + limite de intentos
app.post('/api/login', loginLimiter, (req, res) => {
    const { usuario, password } = req.body;

    if (!usuario || !password) {
        return res.status(400).json({ error: 'Faltan datos' });
    }

    connection.query(
        'SELECT id, usuario, password, rol FROM usuarios WHERE usuario = ?',
        [usuario],
        async (err, rows) => {
            if (err) {
                console.error('Error BD:', err);
                return res.status(500).json({ error: 'Error en BD' });
            }

            if (rows.length === 0) {
                return res.status(401).json({ error: 'Credenciales inválidas' });
            }

            const u = rows[0];

            try {
                let coincide = false;
                const esHashBcrypt =
                    typeof u.password === 'string' &&
                    (u.password.startsWith('$2a$') ||
                     u.password.startsWith('$2b$') ||
                     u.password.startsWith('$2y$'));

                if (esHashBcrypt) {
                    coincide = await bcrypt.compare(password, u.password);
                } else {
                    coincide = password === u.password;

                    if (coincide) {
                        const nuevoHash = await bcrypt.hash(password, 10);
                        connection.query(
                            'UPDATE usuarios SET password = ? WHERE id = ?',
                            [nuevoHash, u.id],
                            (updateErr) => {
                                if (updateErr) {
                                    console.error('Error migrando password:', updateErr);
                                }
                            }
                        );
                    }
                }

                if (!coincide) {
                    return res.status(401).json({ error: 'Credenciales inválidas' });
                }

                const token = jwt.sign(
                    { id: u.id, usuario: u.usuario, rol: u.rol },
                    JWT_SECRET,
                    { expiresIn: '2h' }
                );

                res.json({
                    token,
                    usuario: u.usuario,
                    rol: u.rol
                });
            } catch (error) {
                console.error('Error bcrypt:', error);
                return res.status(500).json({ error: 'Error al validar credenciales' });
            }
        }
    );
});

//////////////////////////////////////////////
// Auto-registro público para usuarios nuevos + limite de creación para evitar spam
app.post('/api/public/registrar', registroLimiter, async (req, res) => {
    const { usuario, password } = req.body;
    const rol = 'invitado'; // Por defecto, los nuevos son invitados

    if (!usuario || !password) {
        return res.status(400).json({ error: 'Faltan datos' });
    }

    connection.query(
        'SELECT * FROM usuarios WHERE usuario = ?',
        [usuario],
        async (err, results) => {
            if (err) return res.status(500).json({ error: 'Error de servidor' });
            if (results.length > 0) return res.status(400).json({ error: 'El usuario ya existe' });

            try {
                const hash = await bcrypt.hash(password, 10);
                connection.query(
                    'INSERT INTO usuarios (usuario, password, rol) VALUES (?, ?, ?)',
                    [usuario, hash, rol],
                    (err) => {
                        if (err) return res.status(500).json({ error: 'Error al guardar' });
                        res.json({ mensaje: 'Registro exitoso' });
                    }
                );
            } catch (error) {
                res.status(500).json({ error: 'Error en el proceso de registro' });
            }
        }
    );
});
////////////////////////////////////////////////////////////


app.post('/api/logout', (req, res) => {
    res.json({ mensaje: 'Sesión cerrada' });
});

// registrar invitado
app.post('/registros', (req, res) => {
    const { usuario, password } = req.body;

    if (!usuario || !password) {
        return res.send('Faltan datos');
    }

    connection.query(
        'SELECT * FROM usuarios WHERE usuario = ?',
        [usuario],
        async (err, results) => {
            if (err) {
                console.error(err);
                return res.status(500).send('Error al consultar usuario');
            }

            if (results.length > 0) {
                return res.send('Usuario ya existe');
            }

            try {
                const hash = await bcrypt.hash(password, 10);

                connection.query(
                    'INSERT INTO usuarios (usuario, password, rol) VALUES (?, ?, ?)',
                    [usuario, hash, 'invitado'],
                    (err, result) => {
                        if (err) {
                            console.error(err);
                            return res.status(500).send('Error al registrar usuario');
                        }

                        res.send('<h3>Cuenta creada correctamente</h3><a href="/login.html">Ir al Login</a>');
                    }
                );
            } catch (error) {
                console.error(error);
                res.status(500).send('Error del servidor');
            }
        }
    );
});

// Registrar usuario
app.post('/registrar', auth, requireRole('admin'), (req, res) => {
    const { usuario, password, rol } = req.body;

    if (!usuario || !password || !rol) {
        return res.send('Faltan datos');
    }

    connection.query(
        'SELECT * FROM usuarios WHERE usuario = ?',
        [usuario],
        async (err, results) => {
            if (err) {
                console.error(err);
                return res.status(500).send('Error al consultar usuario');
            }

            if (results.length > 0) {
                return res.send('Usuario ya existe');
            }

            try {
                const hash = await bcrypt.hash(password, 10);

                connection.query(
                    'INSERT INTO usuarios (usuario, password, rol) VALUES (?, ?, ?)',
                    [usuario, hash, rol],
                    (err, result) => {
                        if (err) {
                            console.error(err);
                            return res.status(500).send('Error al registrar usuario');
                        }

                        res.send('<h3>Usuario registrado correctamente</h3><a href="/gestion.html">Volver</a>');
                    }
                );
            } catch (error) {
                console.error(error);
                res.status(500).send('Error del servidor');
            }
        }
    );
});


// Cambiar contraseña
app.post('/cambiar-password', auth, async (req, res) => {
    const { usuario, passwordActual, nuevaPassword } = req.body;

    if (!usuario || !passwordActual || !nuevaPassword) {
        return res.send('Faltan datos');
    }

    if (req.user.usuario !== usuario && req.user.rol !== 'admin') {
        return res.status(403).send('No autorizado para cambiar esta contraseña');
    }

    connection.query(
        'SELECT * FROM usuarios WHERE usuario = ?',
        [usuario],
        async (err, results) => {
            if (err) {
                console.error(err);
                return res.status(500).send('Error al buscar usuario');
            }

            if (results.length === 0) {
                return res.send('Usuario no encontrado');
            }

            const user = results[0];

            try {
                let coincide = false;
                const esHashBcrypt =
                    typeof user.password === 'string' &&
                    (user.password.startsWith('$2a$') ||
                     user.password.startsWith('$2b$') ||
                     user.password.startsWith('$2y$'));

                if (esHashBcrypt) {
                    coincide = await bcrypt.compare(passwordActual, user.password);
                } else {
                    coincide = passwordActual === user.password;
                }

                if (!coincide) {
                    return res.send('Contraseña actual incorrecta');
                }

                const nuevoHash = await bcrypt.hash(nuevaPassword, 10);

                connection.query(
                    'UPDATE usuarios SET password = ? WHERE id = ?',
                    [nuevoHash, user.id],
                    (err, result) => {
                        if (err) {
                            console.error(err);
                            return res.status(500).send('Error al actualizar contraseña');
                        }

                        res.send('<h3>Contraseña actualizada correctamente</h3><a href="/gestion.html">Volver</a>');
                    }
                );
            } catch (error) {
                console.error(error);
                res.status(500).send('Error del servidor');
            }
        }
    );
});

// Ver usuarios
app.get('/usuarios', auth, requireRole('admin'), (req, res) => {
    connection.query('SELECT id, usuario, password, rol FROM usuarios', (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).send('Error al consultar usuarios');
        }

        const rows = results.map(u => `
            <tr>
                <td>${u.id}</td>
                <td>${u.usuario}</td>
                <td>${u.password}</td>
                <td>${u.rol}</td>
            </tr>
        `).join('');

        res.send(`
            <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
            <div class="container mt-4">
                <h2>Usuarios</h2>
                <table class="table table-bordered">
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Usuario</th>
                            <th>Password</th>
                            <th>Rol</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
                <a href="/gestion.html" class="btn btn-secondary">Volver</a>
            </div>
        `);
    });
});

app.get('/api/responsables', auth, (req, res) => {
    const query = 'SELECT * FROM responsables';
    connection.query(query, (err, results) => {
        if (err) {
            console.error('Error:', err);
            return res.status(500).json({ error: 'Error al obtener responsables' });
        }
        res.json(results);
    });
});

app.get('/api/proyectos', auth, (req, res) => {
    const query = `
        SELECT p.*,
               r.nombre AS responsable_nombre,
               r.puesto AS responsable_puesto
        FROM proyectos p
        LEFT JOIN responsables r ON p.responsable_id = r.id
        ORDER BY
            CASE p.prioridad
                WHEN 'alta' THEN 1
                WHEN 'media' THEN 2
                WHEN 'baja' THEN 3
                ELSE 4
            END ASC,
            p.fecha DESC
    `;

    connection.query(query, (err, results) => {
        if (err) {
            console.error('Error:', err);
            return res.status(500).json({ error: 'Error al obtener proyectos' });
        }

        results = results.map(p => {
            let imagenes = [];
            try {
                imagenes = p.imagen_urls ? JSON.parse(p.imagen_urls) : [];
            } catch {
                imagenes = [];
            }

            return { ...p, imagenes };
        });

        res.json(results);
    });
});

app.get('/api/proyectos/:id', auth, (req, res) => {
    const id = req.params.id;

    connection.query('SELECT * FROM proyectos WHERE id = ?', [id], (err, results) => {
        if (err) {
            console.error('Error:', err);
            return res.status(500).json({ error: 'Error al obtener proyecto' });
        }

        if (results.length === 0) {
            return res.status(404).json({ error: 'Proyecto no encontrado' });
        }

        const proyecto = results[0];
        proyecto.imagenes = proyecto.imagen_urls ? JSON.parse(proyecto.imagen_urls) : [];

        res.json(proyecto);
    });
});

app.post('/api/proyectos', auth, requireRole('admin'), upload.array('imagenes'), (req, res) => {
    const { nombre, descripcion, fecha, prioridad, responsable_id } = req.body;
    const files = req.files || [];

    if (!nombre || !fecha || !prioridad) {
        return res.status(400).json({ error: 'Campos obligatorios faltantes' });
    }

    const imagenes = files.map(f => '/uploads/' + path.basename(f.path));
    const imagenesJSON = JSON.stringify(imagenes);

    connection.query(
        'INSERT INTO proyectos (nombre, descripcion, fecha, prioridad, responsable_id, imagen_urls) VALUES (?, ?, ?, ?, ?, ?)',
        [nombre, descripcion || '', fecha, prioridad, responsable_id || null, imagenesJSON],
        (err, result) => {
            if (err) {
                console.error('Error SQL:', err);
                return res.status(500).json({ error: 'Error al crear proyecto: ' + err.message });
            }
            res.status(201).json({ mensaje: 'Proyecto creado', id: result.insertId });
        }
    );
});

app.put('/api/proyectos/:id', auth, requireRole('admin'), upload.array('imagenes'), (req, res) => {
    const { id } = req.params;
    const { nombre, descripcion, fecha, prioridad, imagenes_existentes, responsable_id } = req.body;
    const files = req.files || [];

    if (!nombre || !fecha || !prioridad) {
        return res.status(400).json({ error: 'Campos obligatorios faltantes' });
    }

    let imagenes = [];
    if (imagenes_existentes) {
        try {
            imagenes = JSON.parse(imagenes_existentes);
        } catch {
            imagenes = [];
        }
    }

    files.forEach(f => imagenes.push('/uploads/' + path.basename(f.path)));
    const imagenesJSON = JSON.stringify(imagenes);

    connection.query(
        'UPDATE proyectos SET nombre = ?, descripcion = ?, fecha = ?, prioridad = ?, responsable_id = ?, imagen_urls = ? WHERE id = ?',
        [nombre, descripcion || '', fecha, prioridad, responsable_id || null, imagenesJSON, id],
        (err, result) => {
            if (err) {
                console.error('Error SQL:', err);
                return res.status(500).json({ error: 'Error al actualizar: ' + err.message });
            }
            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Proyecto no encontrado' });
            }
            res.json({ mensaje: 'Proyecto actualizado' });
        }
    );
});

app.delete('/api/proyectos/:id', auth, requireRole('admin'), (req, res) => {
    const { id } = req.params;

    connection.query('DELETE FROM proyectos WHERE id = ?', [id], (err, result) => {
        if (err) {
            console.error('Error SQL:', err);
            return res.status(500).json({ error: 'Error al eliminar' });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Proyecto no encontrado' });
        }
        res.json({ mensaje: 'Proyecto eliminado' });
    });
});


// Rutas frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'frontend', 'login.html'));
});

app.listen(PORT, () => {
    console.log(`Servidor en http://localhost:${PORT}`);
});