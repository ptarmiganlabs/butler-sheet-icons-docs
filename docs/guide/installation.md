# Installation

Butler Sheet Icons offers multiple installation options to suit different use cases and environments. Choose the option that best fits your needs.

## 🚀 Stand-alone Binaries (Recommended)

The easiest and most common way to use Butler Sheet Icons is with the pre-built binaries. No installation required - just download and run!

### Download

Visit the [GitHub releases page](https://github.com/ptarmiganlabs/butler-sheet-icons/releases/latest) and download the appropriate binary for your platform:

- **Windows**: `butler-sheet-icons-<version>-win.zip`
- **macOS**: `butler-sheet-icons-<version>-macos-arm64.zip` (Apple Silicon). There is no download for Macs with an Intel processor: use the [Docker image](/guide/advanced/docker) there, or run from source as described further down
- **Linux**: `butler-sheet-icons-<version>-linux.zip`

### What is in a download {#what-is-in-a-download}

::: warning Requires BSI 6.2.0 or later
The zip files of earlier versions hold only the program.
:::

Each zip file holds two files:

| File | What it is |
| --- | --- |
| `butler-sheet-icons.exe` (Windows), `butler-sheet-icons` (macOS, Linux) | The program |
| `THIRD-PARTY-NOTICES.txt` | The licences of Butler Sheet Icons and of the open-source software it is built with |

In the macOS zip file, both are in a folder called `butler-sheet-icons`. In the other two, they are at the top.

Butler Sheet Icons is free and open source, under the MIT licence. It is built with other open-source software: Node.js, and close to 200 smaller packages. Most of their licences ask for their text to come along with every copy of the software, and that is what the text file does. It also helps if your organisation reviews the software it installs:

- The list at the top names every package, with its version and its licence.
- The full text of each licence follows below the list.
- The file is made together with the program, so it describes exactly the version you downloaded.

The browser that Butler Sheet Icons uses to take the pictures is not in the download, so it is not in the list either.

**There is nothing you need to do.** The program does not read the file, and works without it. A script that unpacks the zip file finds one more file in it, while the program has the same name and the same place as before. If you pass the program on to somebody else, pass the text file on with it.

The Docker image has its own licence information: see [Where to find the licence information](/guide/advanced/docker#where-to-find-the-licence-information).

### Platform-Specific Notes

#### Windows

- The binary is digitally signed by **Ptarmigan Labs AB**, the publisher Windows shows, **from BSI 5.2.1 onwards**. 5.0.0 to 5.2.0 were signed with a Certum certificate issued to an individual open source developer, so Windows showed a person's name as the publisher. 4.0.0 and 4.1.0 shipped unsigned
- Windows may show a security warning on first run - this is normal, and a signature does not immediately stop it
- No additional dependencies required

See [Windows code signing](/reference/security#windows-code-signing) for how to verify the signature, what it does and does not protect against, and how to build an AppLocker or WDAC rule that keeps matching new releases.

#### macOS

- The binary is notarized by Apple's standard process
- macOS may show a warning on first run - allow it in System Preferences
- Works on Macs with Apple Silicon

#### Linux

- Compatible with most Linux distributions
- May require setting executable permissions: `chmod +x butler-sheet-icons`
- No additional dependencies required

### Verification

After downloading, verify the binary works:

```bash
# Windows
.\butler-sheet-icons.exe --version

# macOS and Linux
./butler-sheet-icons --version
```

## 🐳 Docker Container

Perfect for containerized environments, CI/CD pipelines, or when you prefer isolated execution.

### Pull the Image

```bash
docker pull ptarmiganlabs/butler-sheet-icons:latest
```

### Basic Usage

```bash
docker run -it --rm ptarmiganlabs/butler-sheet-icons:latest --help
```

### With Volume Mounts

For saving screenshots and providing certificates:

```bash
docker run -it --name butler-sheet-icons \
  -v $(pwd)/img:/nodeapp/img \
  -v $(pwd)/cert:/nodeapp/cert \
  --rm ptarmiganlabs/butler-sheet-icons:latest \
  qscloud create-sheet-icons --help
```

### Docker Compose

Create a `docker-compose.yml` file:

```yaml
services:
  butler-sheet-icons:
    image: ptarmiganlabs/butler-sheet-icons:latest
    volumes:
      - ./img:/nodeapp/img
      - ./cert:/nodeapp/cert
    environment:
      - BSI_QSCLOUD_CST_TENANTURL=your-tenant.qlikcloud.com
      - BSI_QSCLOUD_CST_APIKEY=your-api-key
    command: qscloud create-sheet-icons --appid your-app-id
```

## 🔧 Node.js Source Installation

For developers, contributors, or when you need to modify the tool. Requires Node.js knowledge.

### Prerequisites

- [Node.js](https://nodejs.org/) LTS version (tested against latest LTS)
- npm (comes with Node.js)
- Git (for cloning the repository)

### Installation Steps

1. **Clone the repository**:

   ```bash
   git clone https://github.com/ptarmiganlabs/butler-sheet-icons.git
   cd butler-sheet-icons
   ```

2. **Install dependencies**:

   ```bash
   npm install
   ```

3. **Run from source**:

   ```bash
   node src/butler-sheet-icons.js --help
   ```

### Development Setup

For development work:

```bash
# Install development dependencies
npm install --include=dev

# Run tests
npm test

# Run linting
npm run lint

# Build binaries
npm run build
```

## 📁 File Organization

Regardless of installation method, Butler Sheet Icons expects certain file structures:

### Default Directory Structure

```bash
your-working-directory/
├── butler-sheet-icons      # Binary (or node src/)
├── cert/                   # QSEoW certificates (optional)
│   ├── client.pem
│   └── client_key.pem
└── img/                    # Screenshot output (auto-created)
    ├── cloud/
    └── qseow/
```

### Certificate Setup (QSEoW Only)

For Qlik Sense Enterprise on Windows, you'll need certificates:

1. **Export from QMC**:

   - Follow [Qlik's certificate export guide](https://help.qlik.com/en-US/sense-admin/February2022/Subsystems/DeployAdministerQSE/Content/Sense_DeployAdminister/QSEoW/Administer_QSEoW/Managing_QSEoW/export-certificates.htm)
   - Export `client.pem` and `client_key.pem`

2. **Place in cert directory**:

   ```bash
   cert/
   ├── client.pem
   └── client_key.pem
   ```

3. **Specify custom paths** using command line options if needed:

   ```bash
   --certfile /path/to/client.pem \
   --certkeyfile /path/to/client_key.pem
   ```

## 🔍 Verification

After installation, verify everything works:

### Test Basic Functionality

```bash
# Check version
butler-sheet-icons --version

# View help
butler-sheet-icons --help

# List available commands
butler-sheet-icons qscloud --help
butler-sheet-icons qseow --help
```

### Test Browser Installation

```bash
# List installed browsers
butler-sheet-icons browser list-installed

# Install a browser (if none installed)
butler-sheet-icons browser install --browser chrome
```

## 🚨 Troubleshooting Installation

### Common Issues

#### Binary Not Found

```bash
# Make sure it's executable (Linux/macOS)
chmod +x butler-sheet-icons

# Check if it's in your PATH or use full path
./butler-sheet-icons --version
```

#### Security Warnings

**Windows**: Right-click → Properties → Unblock, or run as Administrator initially

**macOS**: System Preferences → Security & Privacy → Allow anyway

#### Docker Permission Issues

```bash
# Fix volume mount permissions
sudo chown -R $(whoami) ./img ./cert
```

#### Node.js Version Issues

```bash
# Check Node.js version
node --version

# Should be LTS version (18.x or later)
# Update if necessary
```

## ⚙️ Next Steps

Now that Butler Sheet Icons is installed:

1. **[Quick Start](/guide/quick-start)** - Try it out with a simple example
2. **[Configuration](/guide/configuration/)** - Set up for your environment
3. **[Examples](/examples/)** - See real-world usage scenarios
4. **[Commands Reference](/reference/commands)** - Explore all available options

---

_Having installation issues? Check our [Troubleshooting Guide](/guide/troubleshooting) or open an issue on [GitHub](https://github.com/ptarmiganlabs/butler-sheet-icons/issues)._
