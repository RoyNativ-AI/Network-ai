// Generate AI avatars for all existing agents
// Run with: node server/generateAvatars.js

const { generateAvatarsForExistingAgents } = require('./agentSpawner');

async function main() {
  console.log('🎨 Starting avatar generation for all agents...\n');
  await generateAvatarsForExistingAgents();
  console.log('\n✅ Done!');
  process.exit(0);
}

main().catch(console.error);
