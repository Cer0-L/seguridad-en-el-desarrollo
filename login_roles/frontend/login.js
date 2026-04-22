const formLogin = document.getElementById('formLogin');
const msg = document.getElementById('msg');
const btnSubmit = formLogin.querySelector('button[type="submit"]');

const token = localStorage.getItem('token');
const usuarioGuardado = localStorage.getItem('usuario');
const rolGuardado = localStorage.getItem('rol');

// Si ya tiene sesión, se manda al inicio
if (token && usuarioGuardado && rolGuardado) {
    window.location.href = 'index.html';
}

formLogin.addEventListener('submit', async (e) => {
    e.preventDefault();

    const usuario = document.getElementById('usuario').value.trim();
    const password = document.getElementById('password').value.trim();

    if (!usuario || !password) {
        msg.textContent = 'Completa usuario y contraseña';
        msg.className = 'mt-3 text-center text-danger';
        return;
    }

    msg.textContent = 'Validando...';
    msg.className = 'mt-3 text-center text-primary';
    btnSubmit.disabled = true;

    const body = { usuario, password };

    try {
        const resp = await fetch('/api/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
        });

        const contentType = resp.headers.get('content-type') || '';
        let data;

        if (contentType.includes('application/json')) {
            data = await resp.json();
        } else {
            const texto = await resp.text();
            data = { error: texto || 'Error inesperado' };
        }

        //  VALIDACIÓN: si no es ok se muestra el error, si es ok se guarda el token y se redirige al inicio
        if (!resp.ok) {
            // Si pasa limites d intentos(limitador bloquea por 15min) 
            if (resp.status === 429) {
                msg.textContent = data.error || 'Demasiados intentos. Espera 15 minutos.';
                msg.className = 'mt-3 text-center text-warning';
            } else {
                // (Credenciales inválidas)
                msg.textContent = data.error || 'Usuario o contraseña incorrectos';
                msg.className = 'mt-3 text-center text-danger'; 
            }
            btnSubmit.disabled = false;
            return;
        }

        // login exitoso:
        localStorage.setItem('token', data.token);
        localStorage.setItem('usuario', data.usuario);
        localStorage.setItem('rol', data.rol);

        msg.textContent = 'Bienvenido ' + data.usuario;
        msg.className = 'mt-3 text-center text-success';

        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1000);

    } catch (error) {
        msg.textContent = 'Error de conexión con el servidor';
        msg.className = 'mt-3 text-center text-danger';
        btnSubmit.disabled = false;
    }
});