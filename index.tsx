/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { GoogleGenAI, Modality, Part } from '@google/genai';

// --- DOM Elements ---
const personUploadInput = document.getElementById('person-upload') as HTMLInputElement;
const outfitUploadInput = document.getElementById('outfit-upload') as HTMLInputElement;
const personPreview = document.getElementById('person-preview') as HTMLImageElement;
const outfitPreview = document.getElementById('outfit-preview') as HTMLImageElement;
const generateBtn = document.getElementById('generate-btn') as HTMLButtonElement;
const resultImage = document.getElementById('result-image') as HTMLImageElement;
const loader = document.getElementById('loader') as HTMLElement;
const resultPlaceholder = document.getElementById('result-placeholder') as HTMLElement;

// --- State ---
let personFile: File | null = null;
let outfitFile: File | null = null;

// --- Gemini AI Initialization ---
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- Event Listeners ---
personUploadInput.addEventListener('change', () => handleFileSelect(personUploadInput, 'person'));
outfitUploadInput.addEventListener('change', () => handleFileSelect(outfitUploadInput, 'outfit'));
generateBtn.addEventListener('click', handleGenerateClick);

// --- Functions ---

/**
 * Handles file selection, updates the preview, and manages button state.
 */
function handleFileSelect(input: HTMLInputElement, type: 'person' | 'outfit') {
  if (input.files && input.files[0]) {
    const file = input.files[0];
    const reader = new FileReader();

    reader.onload = (e) => {
      const previewElement = type === 'person' ? personPreview : outfitPreview;
      previewElement.src = e.target?.result as string;
      previewElement.classList.add('visible');
    };

    reader.readAsDataURL(file);

    if (type === 'person') {
      personFile = file;
    } else {
      outfitFile = file;
    }
  }
  updateGenerateButtonState();
}

/**
 * Enables or disables the generate button based on file inputs.
 */
function updateGenerateButtonState() {
  generateBtn.disabled = !(personFile && outfitFile);
}

/**
 * Converts a File object to a GoogleGenAI.Part object.
 */
async function fileToGenerativePart(file: File): Promise<Part> {
    const base64EncodedData = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
        reader.readAsDataURL(file);
    });
    return {
        inlineData: {
            data: base64EncodedData,
            mimeType: file.type,
        },
    };
}

/**
 * Handles the click event for the generate button.
 */
async function handleGenerateClick() {
  if (!personFile || !outfitFile) {
    alert('Please upload both a person and an outfit image.');
    return;
  }

  // --- UI Update: Start loading ---
  setLoading(true);
  generateBtn.disabled = true;

  try {
    const personImagePart = await fileToGenerativePart(personFile);
    const outfitImagePart = await fileToGenerativePart(outfitFile);
    const textPart = {
        text: `Put the outfit from the second image on the person in the first image. Do not miss any item from the outfit image and do not change the person's pose. Ensure the outfit is accurately represented including all specified details (e.g., shoes, outerwear, accessories), and the look should feel cohesive. Maintain the original environment and lighting of the first image, ensuring the outfit blends naturally into the scene.`
    };

    // --- Call Gemini API ---
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image-preview',
        contents: { parts: [personImagePart, outfitImagePart, textPart] },
        config: {
            responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
    });

    // --- Process Response ---
    const imagePart = response.candidates?.[0]?.content?.parts?.find(part => part.inlineData);

    if (imagePart?.inlineData) {
        const base64Image = imagePart.inlineData.data;
        resultImage.src = `data:${imagePart.inlineData.mimeType};base64,${base64Image}`;
        resultImage.classList.add('visible');
        resultPlaceholder.classList.add('hidden');
    } else {
        throw new Error('No image was generated. The model may have refused the request.');
    }

  } catch (error) {
    console.error('Error generating image:', error);
    alert('An error occurred while generating the image. Please check the console for details.');
    resultPlaceholder.textContent = 'Failed to generate image. Please try again.';
    resultPlaceholder.classList.remove('hidden');
  } finally {
    // --- UI Update: Stop loading ---
    setLoading(false);
    generateBtn.disabled = false;
  }
}

/**
 * Manages the loading state of the UI.
 * @param isLoading - Whether to show or hide the loader.
 */
function setLoading(isLoading: boolean) {
    if (isLoading) {
        loader.classList.remove('hidden');
        resultImage.classList.remove('visible');
        resultPlaceholder.classList.add('hidden');
    } else {
        loader.classList.add('hidden');
    }
}

// --- Initial Setup ---
updateGenerateButtonState();
