const form = document.getElementById('formRegistro');
const msg = document.getElementById('reg_msg');
const btn = document.getElementById('btnRegistrar');

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const usuario = document.getElementById('reg_usuario').value.trim();
    const password = document.getElementById('reg_password').value.trim();

    msg.textContent = 'Procesando...';
    msg.className = 'mt-3 text-center text-primary';
    btn.disabled = true;

    try {
        const resp = await fetch('/api/public/registrar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ usuario, password })
        });

        const data = await resp.json();

        if (resp.ok) {
            msg.textContent = '¡Registro exitoso! Redirigiendo al login...';
            msg.className = 'mt-3 text-center text-success';
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 2000);
        } else {
            msg.textContent = data.error || 'Error al registrar';
            msg.className = 'mt-3 text-center text-danger';
            btn.disabled = false;
        }
    } catch (error) {
        msg.textContent = 'Error de conexión';
        msg.className = 'mt-3 text-center text-danger';
        btn.disabled = false;
    }
});