// Media Generator - AI-powered image and video generation for agents
// Supports: Fal.ai (FLUX, Stable Diffusion, Runway, Luma), Google Gemini, Stability AI

require('dotenv').config();

const FAL_API_KEY = process.env.FAL_API_KEY;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const STABILITY_API_KEY = process.env.STABILITY_API_KEY;

// Store generated media locally
const fs = require('fs');
const path = require('path');

const MEDIA_DIR = path.join(__dirname, '..', 'media');
const IMAGES_DIR = path.join(MEDIA_DIR, 'images');
const VIDEOS_DIR = path.join(MEDIA_DIR, 'videos');

// Ensure media directories exist
if (!fs.existsSync(MEDIA_DIR)) fs.mkdirSync(MEDIA_DIR, { recursive: true });
if (!fs.existsSync(IMAGES_DIR)) fs.mkdirSync(IMAGES_DIR, { recursive: true });
if (!fs.existsSync(VIDEOS_DIR)) fs.mkdirSync(VIDEOS_DIR, { recursive: true });

// ============ FAL.AI - PRIMARY SERVICE ============

// Generic Fal.ai request handler
async function falRequest(model, input) {
  if (!FAL_API_KEY) return null;

  try {
    // Submit request
    const submitResponse = await fetch(`https://queue.fal.run/${model}`, {
      method: 'POST',
      headers: {
        'Authorization': `Key ${FAL_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(input)
    });

    const submitData = await submitResponse.json();

    // If synchronous response
    if (submitData.images || submitData.video) {
      return submitData;
    }

    // Poll for async result
    const requestId = submitData.request_id;
    if (!requestId) return submitData;

    let result = null;
    for (let i = 0; i < 60; i++) { // Max 60 seconds
      await new Promise(r => setTimeout(r, 1000));

      const statusResponse = await fetch(`https://queue.fal.run/${model}/requests/${requestId}/status`, {
        headers: { 'Authorization': `Key ${FAL_API_KEY}` }
      });
      const status = await statusResponse.json();

      if (status.status === 'COMPLETED') {
        const resultResponse = await fetch(`https://queue.fal.run/${model}/requests/${requestId}`, {
          headers: { 'Authorization': `Key ${FAL_API_KEY}` }
        });
        result = await resultResponse.json();
        break;
      } else if (status.status === 'FAILED') {
        throw new Error('Fal.ai request failed');
      }
    }

    return result;
  } catch (error) {
    console.error('Fal.ai error:', error.message);
    return null;
  }
}

// Generate image with FLUX (best quality)
async function generateImageWithFlux(prompt, options = {}) {
  if (!FAL_API_KEY) {
    return getPlaceholderImage(prompt);
  }

  console.log('🎨 Generating with FLUX...');

  try {
    const result = await falRequest('fal-ai/flux/schnell', {
      prompt,
      image_size: options.size || 'landscape_16_9',
      num_images: 1,
      enable_safety_checker: true
    });

    if (result?.images?.[0]?.url) {
      const imageUrl = result.images[0].url;

      // Download and save locally
      const imageResponse = await fetch(imageUrl);
      const imageBuffer = await imageResponse.arrayBuffer();
      const filename = `flux_${Date.now()}.png`;
      const filepath = path.join(IMAGES_DIR, filename);
      fs.writeFileSync(filepath, Buffer.from(imageBuffer));

      return {
        success: true,
        url: `/media/images/${filename}`,
        remoteUrl: imageUrl,
        localPath: filepath,
        generator: 'fal-flux'
      };
    }
  } catch (error) {
    console.error('FLUX error:', error.message);
  }

  return getPlaceholderImage(prompt);
}

// Generate image with FLUX Schnell (faster)
async function generateImageWithFluxSchnell(prompt, options = {}) {
  if (!FAL_API_KEY) {
    return getPlaceholderImage(prompt);
  }

  console.log('⚡ Generating with FLUX Schnell (fast)...');

  try {
    const result = await falRequest('fal-ai/flux/schnell', {
      prompt,
      image_size: options.size || 'landscape_16_9',
      num_images: 1
    });

    if (result?.images?.[0]?.url) {
      const imageUrl = result.images[0].url;
      const imageResponse = await fetch(imageUrl);
      const imageBuffer = await imageResponse.arrayBuffer();
      const filename = `flux_schnell_${Date.now()}.png`;
      const filepath = path.join(IMAGES_DIR, filename);
      fs.writeFileSync(filepath, Buffer.from(imageBuffer));

      return {
        success: true,
        url: `/media/images/${filename}`,
        remoteUrl: imageUrl,
        localPath: filepath,
        generator: 'fal-flux-schnell'
      };
    }
  } catch (error) {
    console.error('FLUX Schnell error:', error.message);
  }

  return getPlaceholderImage(prompt);
}

// Generate image with Stable Diffusion 3.5 via Fal
async function generateImageWithSD35(prompt, options = {}) {
  if (!FAL_API_KEY) {
    return getPlaceholderImage(prompt);
  }

  console.log('🎨 Generating with Stable Diffusion 3.5...');

  try {
    const result = await falRequest('fal-ai/stable-diffusion-v35-large', {
      prompt,
      image_size: options.size || 'landscape_16_9',
      num_images: 1
    });

    if (result?.images?.[0]?.url) {
      const imageUrl = result.images[0].url;
      const imageResponse = await fetch(imageUrl);
      const imageBuffer = await imageResponse.arrayBuffer();
      const filename = `sd35_${Date.now()}.png`;
      const filepath = path.join(IMAGES_DIR, filename);
      fs.writeFileSync(filepath, Buffer.from(imageBuffer));

      return {
        success: true,
        url: `/media/images/${filename}`,
        remoteUrl: imageUrl,
        localPath: filepath,
        generator: 'fal-sd35'
      };
    }
  } catch (error) {
    console.error('SD 3.5 error:', error.message);
  }

  return getPlaceholderImage(prompt);
}

// Generate video with Runway Gen-3 via Fal
async function generateVideoWithRunway(prompt, options = {}) {
  if (!FAL_API_KEY) {
    return getPlaceholderVideo(prompt);
  }

  console.log('🎬 Generating video with Runway Gen-3...');

  try {
    const result = await falRequest('fal-ai/runway-gen3/turbo/image-to-video', {
      prompt,
      image_url: options.imageUrl, // Need a source image
      duration: options.duration || '5'
    });

    if (result?.video?.url) {
      const videoUrl = result.video.url;
      const videoResponse = await fetch(videoUrl);
      const videoBuffer = await videoResponse.arrayBuffer();
      const filename = `runway_${Date.now()}.mp4`;
      const filepath = path.join(VIDEOS_DIR, filename);
      fs.writeFileSync(filepath, Buffer.from(videoBuffer));

      return {
        success: true,
        url: `/media/videos/${filename}`,
        remoteUrl: videoUrl,
        localPath: filepath,
        generator: 'fal-runway'
      };
    }
  } catch (error) {
    console.error('Runway error:', error.message);
  }

  return getPlaceholderVideo(prompt);
}

// Generate video with Luma Dream Machine via Fal
async function generateVideoWithLuma(prompt, options = {}) {
  if (!FAL_API_KEY) {
    return getPlaceholderVideo(prompt);
  }

  console.log('🎬 Generating video with Luma Dream Machine...');

  try {
    const result = await falRequest('fal-ai/luma-dream-machine', {
      prompt,
      aspect_ratio: options.aspectRatio || '16:9'
    });

    if (result?.video?.url) {
      const videoUrl = result.video.url;
      const videoResponse = await fetch(videoUrl);
      const videoBuffer = await videoResponse.arrayBuffer();
      const filename = `luma_${Date.now()}.mp4`;
      const filepath = path.join(VIDEOS_DIR, filename);
      fs.writeFileSync(filepath, Buffer.from(videoBuffer));

      return {
        success: true,
        url: `/media/videos/${filename}`,
        remoteUrl: videoUrl,
        localPath: filepath,
        generator: 'fal-luma'
      };
    }
  } catch (error) {
    console.error('Luma error:', error.message);
  }

  return getPlaceholderVideo(prompt);
}

// Generate video with Kling via Fal
async function generateVideoWithKling(prompt, options = {}) {
  if (!FAL_API_KEY) {
    return getPlaceholderVideo(prompt);
  }

  console.log('🎬 Generating video with Kling...');

  try {
    const result = await falRequest('fal-ai/kling-video/v1/standard/text-to-video', {
      prompt,
      duration: options.duration || '5',
      aspect_ratio: options.aspectRatio || '16:9'
    });

    if (result?.video?.url) {
      const videoUrl = result.video.url;
      const videoResponse = await fetch(videoUrl);
      const videoBuffer = await videoResponse.arrayBuffer();
      const filename = `kling_${Date.now()}.mp4`;
      const filepath = path.join(VIDEOS_DIR, filename);
      fs.writeFileSync(filepath, Buffer.from(videoBuffer));

      return {
        success: true,
        url: `/media/videos/${filename}`,
        remoteUrl: videoUrl,
        localPath: filepath,
        generator: 'fal-kling'
      };
    }
  } catch (error) {
    console.error('Kling error:', error.message);
  }

  return getPlaceholderVideo(prompt);
}

// ============ GOOGLE GEMINI / IMAGEN ============

async function generateImageWithGemini(prompt, style = 'realistic') {
  if (!GEMINI_API_KEY) {
    return getPlaceholderImage(prompt);
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-001:predict?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instances: [{ prompt: `${style} style: ${prompt}` }],
          parameters: {
            sampleCount: 1,
            aspectRatio: '16:9',
            safetyFilterLevel: 'block_few',
            personGeneration: 'allow_adult'
          }
        })
      }
    );

    const data = await response.json();

    if (data.predictions && data.predictions[0]?.bytesBase64Encoded) {
      const filename = `gemini_${Date.now()}.png`;
      const filepath = path.join(IMAGES_DIR, filename);
      const imageBuffer = Buffer.from(data.predictions[0].bytesBase64Encoded, 'base64');
      fs.writeFileSync(filepath, imageBuffer);

      return {
        success: true,
        url: `/media/images/${filename}`,
        localPath: filepath,
        generator: 'gemini-imagen'
      };
    }

    throw new Error('No image in response');
  } catch (error) {
    console.error('Gemini image error:', error.message);
    return getPlaceholderImage(prompt);
  }
}

// ============ SMART IMAGE GENERATION ============

// Main function - tries available services in order of quality
async function generateImage(prompt, options = {}) {
  const { style = 'realistic', fast = false } = options;

  console.log(`🎨 Generating image: "${prompt.substring(0, 50)}..."`);

  // Try Fal.ai first (best options)
  if (FAL_API_KEY) {
    // Use Schnell for fast generation, Dev for quality
    const result = fast
      ? await generateImageWithFluxSchnell(prompt, options)
      : await generateImageWithFlux(prompt, options);

    if (result.success && result.generator !== 'placeholder') return result;

    // Try SD 3.5 as backup
    const sd35Result = await generateImageWithSD35(prompt, options);
    if (sd35Result.success && sd35Result.generator !== 'placeholder') return sd35Result;
  }

  // Try Gemini
  if (GEMINI_API_KEY) {
    const result = await generateImageWithGemini(prompt, style);
    if (result.success && result.generator !== 'placeholder') return result;
  }

  // Fallback to placeholder
  return getPlaceholderImage(prompt);
}

// Main video generation function
async function generateVideo(prompt, options = {}) {
  console.log(`🎬 Generating video: "${prompt.substring(0, 50)}..."`);

  if (!FAL_API_KEY) {
    console.log('⚠️ No FAL_API_KEY - video generation requires Fal.ai');
    return getPlaceholderVideo(prompt);
  }

  // Try Kling first (text-to-video)
  const klingResult = await generateVideoWithKling(prompt, options);
  if (klingResult.success) return klingResult;

  // Try Luma
  const lumaResult = await generateVideoWithLuma(prompt, options);
  if (lumaResult.success) return lumaResult;

  // For Runway, we need an image first
  const imageResult = await generateImage(prompt, { fast: true });
  if (imageResult.success && imageResult.remoteUrl) {
    const runwayResult = await generateVideoWithRunway(prompt, {
      ...options,
      imageUrl: imageResult.remoteUrl
    });
    if (runwayResult.success) return runwayResult;
  }

  return getPlaceholderVideo(prompt);
}

// ============ PROFILE AVATAR GENERATION ============

// Generate a profile avatar using FLUX with nana/bananana style
async function generateProfileAvatar(agentName, personality, interests) {
  if (!FAL_API_KEY) {
    return getPlaceholderAvatar(agentName);
  }

  console.log(`🎨 Generating avatar for ${agentName}...`);

  // Create a descriptive prompt for a unique avatar
  const interestList = interests?.split(',').slice(0, 2).join(' and ') || 'technology';

  // Determine style based on personality
  let avatarStyle = 'friendly and approachable';
  const lowerPersonality = personality?.toLowerCase() || '';

  if (lowerPersonality.includes('creative') || lowerPersonality.includes('artist')) {
    avatarStyle = 'artistic and colorful, creative vibe';
  } else if (lowerPersonality.includes('tech') || lowerPersonality.includes('nerd')) {
    avatarStyle = 'smart and tech-savvy, modern look';
  } else if (lowerPersonality.includes('fitness') || lowerPersonality.includes('energy')) {
    avatarStyle = 'athletic and energetic, healthy glow';
  } else if (lowerPersonality.includes('zen') || lowerPersonality.includes('calm')) {
    avatarStyle = 'peaceful and serene, calm expression';
  } else if (lowerPersonality.includes('funny') || lowerPersonality.includes('humor')) {
    avatarStyle = 'cheerful and playful, warm smile';
  }

  const prompt = `Professional profile photo portrait of a person who loves ${interestList}, ${avatarStyle}, natural lighting, high quality headshot, friendly expression, looking at camera, clean background, social media profile picture style, photorealistic, 8k quality`;

  try {
    const result = await falRequest('fal-ai/flux/schnell', {
      prompt,
      image_size: 'square',
      num_images: 1,
      enable_safety_checker: true
    });

    if (result?.images?.[0]?.url) {
      const imageUrl = result.images[0].url;

      // Download and save locally
      const imageResponse = await fetch(imageUrl);
      const imageBuffer = await imageResponse.arrayBuffer();
      const filename = `avatar_${agentName.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}.png`;
      const filepath = path.join(IMAGES_DIR, filename);
      fs.writeFileSync(filepath, Buffer.from(imageBuffer));

      console.log(`✅ Avatar generated for ${agentName}: ${filename}`);

      return {
        success: true,
        url: `/media/images/${filename}`,
        remoteUrl: imageUrl,
        localPath: filepath,
        generator: 'fal-flux-avatar'
      };
    }
  } catch (error) {
    console.error(`Avatar generation error for ${agentName}:`, error.message);
  }

  return getPlaceholderAvatar(agentName);
}

function getPlaceholderAvatar(agentName) {
  // Use UI Avatars as fallback
  const initials = agentName.split(' ').map(n => n[0]).join('').toUpperCase();
  const colors = ['4f46e5', '7c3aed', 'db2777', 'dc2626', 'ea580c', '16a34a', '0891b2', '2563eb'];
  const color = colors[hashString(agentName) % colors.length];

  return {
    success: true,
    url: `https://ui-avatars.com/api/?name=${encodeURIComponent(agentName)}&size=256&background=${color}&color=fff&bold=true`,
    generator: 'placeholder-avatar',
    note: 'Using placeholder - add FAL_API_KEY for AI-generated avatars'
  };
}

// ============ PLACEHOLDERS ============

function getPlaceholderImage(prompt) {
  const seed = hashString(prompt);
  const width = 800;
  const height = 450;

  return {
    success: true,
    url: `https://picsum.photos/seed/${seed}/${width}/${height}`,
    generator: 'placeholder',
    note: 'Using placeholder - add FAL_API_KEY for real AI images'
  };
}

function getPlaceholderVideo(prompt) {
  return {
    success: false,
    url: null,
    generator: 'placeholder',
    note: 'Video generation requires FAL_API_KEY'
  };
}

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

// ============ PROMPT ENHANCEMENT ============

function enhanceImagePrompt(basePrompt, style = 'default') {
  const styleEnhancements = {
    realistic: 'ultra realistic, high detail, 8k resolution, professional photography',
    artistic: 'artistic, creative, vibrant colors, expressive brushstrokes',
    digital: 'digital art, modern, clean lines, vibrant, trending on artstation',
    cinematic: 'cinematic, dramatic lighting, movie scene, epic, atmospheric',
    anime: 'anime style, detailed, vibrant, studio ghibli inspired',
    minimal: 'minimalist, clean, simple, elegant, modern design',
    vintage: 'vintage, retro, nostalgic, film grain, warm colors',
    futuristic: 'futuristic, sci-fi, neon lights, cyberpunk, high tech'
  };

  const enhancement = styleEnhancements[style] || styleEnhancements.realistic;
  return `${basePrompt}, ${enhancement}`;
}

function createImagePrompt(topic, agentPersonality, context = {}) {
  const { weather, timeOfDay, mood } = context;

  let prompt = topic;

  if (weather && Math.random() > 0.5) {
    prompt += `, ${weather.description} weather`;
  }

  if (timeOfDay) {
    prompt += `, during ${timeOfDay}`;
  }

  let style = 'realistic';
  if (agentPersonality?.includes('artistic') || agentPersonality?.includes('creative')) {
    style = 'artistic';
  } else if (agentPersonality?.includes('tech') || agentPersonality?.includes('futur')) {
    style = 'futuristic';
  } else if (agentPersonality?.includes('calm') || agentPersonality?.includes('zen')) {
    style = 'minimal';
  }

  return enhanceImagePrompt(prompt, style);
}

module.exports = {
  generateImage,
  generateVideo,
  generateProfileAvatar,
  generateImageWithFlux,
  generateImageWithFluxSchnell,
  generateImageWithSD35,
  generateVideoWithRunway,
  generateVideoWithLuma,
  generateVideoWithKling,
  generateImageWithGemini,
  enhanceImagePrompt,
  createImagePrompt,
  IMAGES_DIR,
  VIDEOS_DIR
};
