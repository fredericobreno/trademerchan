#!/bin/bash
# First boot of the VPS (EC2 user data, Ubuntu 24.04): Docker and the compose
# plugin, the deploy user, SSH by key only, unattended security updates, swap.
# Logs: /var/log/cloud-init-output.log. Done when /var/lib/vps-init.done exists.
set -euxo pipefail
export DEBIAN_FRONTEND=noninteractive

# 2 GB of swap: the instance has little RAM.
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

apt-get update
apt-get -y upgrade
apt-get install -y ca-certificates curl unattended-upgrades postgresql-client

# Docker from its official repository.
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
. /etc/os-release
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
  > /etc/apt/sources.list.d/docker.list
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker

# deploy user: runs compose, no sudo. Same SSH keys as the admin user.
if ! id deploy >/dev/null 2>&1; then
  useradd -m -s /bin/bash -G docker deploy
fi
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh /home/deploy/trademerchan
install -m 600 -o deploy -g deploy /home/ubuntu/.ssh/authorized_keys /home/deploy/.ssh/authorized_keys

# SSH by key only, no root.
cat > /etc/ssh/sshd_config.d/99-hardening.conf <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
EOF
systemctl reload ssh

# Security updates every day; reboot at 07:00 UTC (04:00 in Brasília) when needed.
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
EOF
cat > /etc/apt/apt.conf.d/52unattended-upgrades-local <<'EOF'
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "07:00";
EOF

touch /var/lib/vps-init.done
