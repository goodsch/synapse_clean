const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3333;

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// Serve index.html for root route
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Always bind to 0.0.0.0 for network access (headless server requirement)
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🧠 Synapse UI Prototypes Server`);
  console.log(`📡 Server running on http://0.0.0.0:${PORT}`);
  console.log(`🌐 Network accessible at http://[your-ip]:${PORT}`);
  console.log(`💻 Local access at http://localhost:${PORT}`);
});