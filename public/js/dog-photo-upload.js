document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('dog-photos');
    const preview = document.getElementById('dog-photo-preview');
    if (!input || !preview) return;

    input.addEventListener('change', () => {
        preview.querySelectorAll('img').forEach((image) => URL.revokeObjectURL(image.src));
        preview.replaceChildren();
        if (input.files.length > 5) {
            input.setCustomValidity('Selecione no máximo 5 fotos.');
            input.reportValidity();
            input.value = '';
            input.setCustomValidity('');
            return;
        }

        input.setCustomValidity('');
        Array.from(input.files).forEach((file) => {
            const image = document.createElement('img');
            image.alt = `Prévia: ${file.name}`;
            image.src = URL.createObjectURL(file);
            preview.append(image);
        });
    });
});
