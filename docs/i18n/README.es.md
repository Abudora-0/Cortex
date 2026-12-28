<div align="center">

# Cortex

**Para estudiantes de UET Lahore: notas del LMS, horario y GPA en un solo sitio.**

[Aplicación en línea](https://cortexlms.vercel.app/)

[English](../../README.md) · [اردو](README.ur.md) · [हिन्दी](README.hi.md) · [简体中文](README.zh-CN.md) · Español · [Français](README.fr.md) · [العربية](README.ar.md)

</div>

## Qué hace

- Muestra tus resultados oficiales de OBE, el GPA de cada semestre, tu CGPA y el avance de la carrera.
- GPA Lab: prueba notas en las asignaturas sin calificar o añade asignaturas futuras y mira cómo quedaría tu CGPA.
- Calculadora: calcula el GPA de varios semestres, suma asignaturas nuevas a tu expediente y te dice qué necesitas para llegar a un CGPA objetivo.
- La lectura de datos se ha comprobado con una cuenta real del LMS. La ventana de la extensión todavía no se ha probado en Chrome.
- Trabajos, tareas pendientes, apuntes y un directorio de profesores. Si el sitio tiene activado Google Classroom, tus trabajos aparecen aquí, pero se siguen entregando en Classroom.
- Asistencia: los recuentos llegan con la sincronización del LMS, o anotas las clases tú. Cortex muestra tu porcentaje frente al límite del 75% y cuántas clases puedes faltar aún.
- Drive: consulta tu carpeta universitaria de Google Drive, solo lectura.
- Seis temas de color, modo claro y oscuro, diseño para móvil y opción de añadirlo a la pantalla de inicio.

## Conectar tu LMS

El inicio de sesión del LMS tiene la comprobación "I'm not a robot", así que un servidor no puede entrar por ti. Cortex lee los datos desde tu propio navegador con la sesión abierta. Nunca ve ni guarda tu contraseña del LMS.

### Extensión de navegador (portátil u ordenador)

1. En Cortex, abre Settings, pulsa Download Cortex Connect y descomprime el archivo.
2. Abre `chrome://extensions` (o `edge://extensions`), activa el modo de desarrollador, pulsa Load unpacked y elige la carpeta `cortex-connect`.
3. Recarga Settings y pulsa Connect LMS.

Se abre una ventana pequeña del LMS. Inicia sesión y marca el captcha. La sincronización arranca sola y la ventana se cierra al terminar.

### Marcador (móvil, o si no quieres instalar nada)

Copia el marcador Cortex Sync desde Settings. Inicia sesión en el LMS y ejecútalo. Carga el script de sincronización desde Cortex, así que las correcciones llegan sin volver a crearlo.

### Qué se sincroniza

Perfil, resultados con notas y profesores, programas de las asignaturas, las asignaturas de este semestre, la asistencia y el horario semanal. Las notas se guardan tal como las puso la universidad, porque UET califica de forma relativa y un mismo porcentaje puede dar letras distintas.

La sincronización solo sustituye los datos del LMS. Lo que añadiste a mano se conserva, y un programa que hayas editado no se sobrescribe.

Límites:

- La asistencia aparece cuando los profesores empiezan a registrarla. A partir de entonces, la sincronización sustituye los recuentos que anotaste en esa asignatura.
- El horario supone que la primera hora empieza a las 8:00 y que cada una dura una hora, salvo que el LMS indique las horas.
- La extensión y la importación del horario se han probado con datos inventados, todavía no con una cuenta real del LMS.

## Horario desde el PDF del departamento

En la página Schedule, elige el PDF de horarios del departamento y tu sección. Cortex añade solo las clases de tu sección, con aula y profesor, y conserva las que escribiste a mano. El archivo se lee en tu dispositivo y también funciona en el móvil. El lector está hecho para el formato del horario departamental de UET.

## Ejecutarlo en local

```bash
npm install
cp .env.example .env
npm run dev        # http://localhost:3001
```

Pon `AUTH_SECRET` en `.env` (`npx auth secret` genera uno). La base de datos es un archivo SQLite local. Con `npm run dev` puedes entrar solo con un correo. El acceso con Google, Drive, el modo de poca memoria y el despliegue se explican en el [README en inglés](../../README.md#running-it-locally).

## Licencia

© 2026 Muhammad Abdullah. Todos los derechos reservados. Puedes leer el código y ejecutarlo para tu uso personal. Para publicarlo o venderlo necesitas permiso por escrito. Consulta [LICENSE](../../LICENSE).
