---
title: "Kubernetes game servers: lock them down and keep ping low"
description: "Secure dedicated game servers on Kubernetes without adding latency: Agones, dedicated nodes, CPU pinning and DDoS limits, with Rocket League as the example."
pubDate: 2026-12-18
tags: [kubernetes, security, gaming, aws]
proof: []
image: /images/kubernetes-game-server-security-low-latency-rocket-league/cover.png
imageAlt: "Secure game servers on Kubernetes without adding ping — Rocket League as the yardstick."
tldr: "A competitive game server is a latency-sensitive, internet-facing UDP workload, which makes it a hard fit for default Kubernetes settings. Security and ping are separate jobs. Isolate game servers on their own node pool, open only one UDP port range, run restricted pods and let the server, not the client, decide the outcome. For low ping, place servers near players, skip the load balancer with hostPort, give pods exclusive CPUs and keep a warm buffer of ready servers. Rocket League, with its publicly reported 120 Hz physics and its DDoS history, shows why both matter."
---

A dedicated game server is one of the harder things to run on Kubernetes. It is exposed to the whole internet over UDP, it has to answer in a few milliseconds, and every extra hop or throttled CPU period shows up as lag that a player can feel. The good news is that security and ping do not have to trade against each other, as long as you pick the controls that cost nothing on the hot path.

NubiCode is a nearshore cloud-native and AI infrastructure engineering company, and securing Kubernetes workloads is a large part of our work. We have not operated a live game, so the Rocket League details below are from public sources and are marked as such. The Kubernetes configuration is standard, and we link the official documentation for it.

<figure class="diagram">
  <img src="/images/kubernetes-game-server-security-low-latency-rocket-league/diagram.png" alt="Diagram of game servers on Kubernetes. Player path over UDP: the player's game client connects to an optional edge layer (AWS Shield and Global Accelerator), then to a game node using hostPort with no load balancer, then to a GameServer pod managed by Agones that hosts one match. Security controls: a dedicated node pool, default-deny networking that opens one UDP port range, and restricted pods with short-lived tokens where the server decides. Low-ping controls: a region close to players, the static CPU Manager with Guaranteed pods and integer CPUs, and a warm buffer of Ready servers from the Fleet Autoscaler." width="1200" height="720" loading="lazy" decoding="async" />
  <figcaption>Security and latency are separate controls on the same UDP path from player to game server.</figcaption>
</figure>

## Why Rocket League is a useful yardstick

Rocket League is a small-arena, physics-heavy game where a few milliseconds change who reaches the ball first, which makes it a good model for what a competitive game demands of its servers. We do not know how Psyonix and Epic run its servers, and we are not claiming it runs on Kubernetes. We use it only for what has been publicly reported:

- **Physics at 120 Hz.** A [summary of Psyonix's "It is Rocket Science" talk](https://glasp.co/youtube/ueEmiDM94IE) says the simulation runs at 120 Hz, about 8 ms per frame. A [2018 Steam thread](https://steamcommunity.com/app/252950/discussions/0/1693788202025800838) quoting a Psyonix network developer says the same, even on dedicated servers.
- **Network updates around 60 Hz.** [Battle(non)sense's testing, reported by Game Developer](https://www.gamedeveloper.com/console/how-i-rocket-league-i-s-netcode-stacks-up-against-other-online-games), found dedicated servers with an average update rate of about 60 Hz, and about 60 ms for one player's jump to appear on another player's screen. That is a third-party measurement, not an official figure.
- **Server hiccups are not ping.** Psyonix's [2017 letter from its CEO](https://www.rocketleague.com/news/server-performance-a-letter-from-our-ceo/) says server lag spikes show up as in-game hiccups independent of a player's ping to the server. A server that stalls hurts players with a perfect connection.
- **Attacks are real.** Psyonix's [August 2024 post](https://www.rocketleague.com/news/improvements-to-rocket-league-game-servers) says DDoS attacks hurt match quality that summer and that it deployed fixes against popular methods. [GGRecon](https://ggrecon.com/articles/epic-games-rolls-out-new-update-to-protect-rocket-league-from-ddos-attacks) reports that attacked matches now end as "No Contest", so an attacker cannot win by disrupting a game.

Two lessons carry over to any game. The server has to hold a steady frame time, not just have a fast network path, and anything on the public internet that matters to players will be attacked.

## Run game servers with Agones, not a Deployment

Kubernetes Services and load balancers assume short, stateless requests. A match is a long-lived stateful session on one process, and the client needs a direct connection to that server's IP and port. [Agones](https://github.com/agones-dev/agones) is the open-source project for this. It adds `GameServer`, `Fleet` and `GameServerAllocation` resources, allocates ports and manages each server's lifetime, and the [GKE documentation](https://docs.cloud.google.com/kubernetes-engine/docs/how-to/autopilot-hostport) notes that dedicated game servers need a direct connection rather than a load balancer.

A minimal fleet looks like this:

```yaml
apiVersion: agones.dev/v1
kind: Fleet
metadata:
  name: arena
  namespace: game-servers
spec:
  replicas: 20
  template:
    spec:
      ports:
        - name: game
          portPolicy: Dynamic
          containerPort: 7777
          protocol: UDP
      health:
        initialDelaySeconds: 30
        periodSeconds: 5
      template:
        spec:
          nodeSelector:
            pool: game-servers
          tolerations:
            - key: game-servers
              operator: Exists
              effect: NoSchedule
          containers:
            - name: server
              image: registry.example.com/arena-server@sha256:<digest>
              resources:
                requests: { cpu: "2", memory: 2Gi }
                limits: { cpu: "2", memory: 2Gi }
```

With `portPolicy: Dynamic`, Agones picks a host port from a configured range (7000 to 8000 by default) and the client connects straight to the node. Pin the image by digest, the same way we describe in [immutable image tags](/immutable-image-tags-git-sha), so a match never runs a surprise build.

## Security: what to lock down

### 1. Give game servers their own node pool

Game nodes need public addresses, so they are the part of your cluster most exposed to the internet. Keep everything else off them. Put them in a separate node pool and subnet, taint them so only game pods schedule there (the `tolerations` above), and keep databases, internal APIs and the control plane in private subnets. If one game server is compromised, the attacker lands on a node with nothing else of value.

### 2. Open one UDP range, and nothing else

At the cloud layer, the node security group should allow inbound UDP only on the Agones port range and deny the rest from the internet. Inside the cluster, start every game namespace from default-deny:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny
  namespace: game-servers
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
  egress:
    - to:
        - namespaceSelector: {}
          podSelector:
            matchLabels: { k8s-app: kube-dns }
      ports:
        - { protocol: UDP, port: 53 }
```

A game server rarely needs outbound access beyond DNS and your matchmaker or session API, so add only those. Whether a policy applies to traffic arriving on a `hostPort` depends on your network plugin, so test it with a real connection rather than assuming. The cloud security group is the control you can rely on for the public port. This is the same default-deny idea we use for agents in [sandboxing AI agents on Kubernetes](/sandboxing-ai-agents-kubernetes).

### 3. Restrict the pod, and be honest about sandboxes

Label the namespace for the [Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/) and run the server without root or extra privileges:

```yaml
securityContext:
  runAsNonRoot: true
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities: { drop: [ALL] }
  seccompProfile: { type: RuntimeDefault }
```

Enforce `baseline` at minimum and move to `restricted` once you have confirmed your Agones version and server image run under it. Do not put secrets in the image or the pod spec. Hand each match a short-lived session token from your allocator and let the server validate it.

We would not put gVisor or another user-space sandbox on the hot path of a latency-sensitive server without measuring it first. It is the right tool for running untrusted code, as in the post linked above, but it adds overhead to system calls and networking. For a server you build yourself, hardened defaults, a dedicated node pool and a read-only filesystem give most of the benefit at no cost to frame time.

### 4. Make the server authoritative

Most game security problems are not Kubernetes problems. The server should decide the outcome of a match, validate every input from a client for plausible speed and position, and rate-limit packets per source. A client you cannot trust is the normal case, and clients that cheat or flood your port are part of the job.

### 5. Plan for floods at the edge

You cannot fix a volumetric UDP flood inside a pod. AWS Shield Standard is applied automatically to AWS resources, and [Shield Advanced](https://aws.amazon.com/shield/) is the paid tier with more detection and response support. For the application layer, do what Psyonix reports doing: detect attacks and treat disrupted matches as void, so an attack gains the attacker nothing. Make your session tokens expire, drop traffic from sources that never complete the handshake, and keep per-match state small so a flood against one server cannot take down a node.

## Low ping: what actually moves the number

### 1. Region first

Network distance sets the floor. Deploy fleets in the regions where your players are and measure round-trip time from real clients, not from your laptop. No setting below beats a closer region. If players are spread out, [AWS Global Accelerator](https://aws.amazon.com/global-accelerator/) supports UDP and routes traffic onto the AWS backbone, which can help for players far from the region. It adds a hop, so compare it against direct connections with real measurements.

### 2. No load balancer on the game path

A direct `hostPort` connection avoids proxying and the extra hop. Use a load balancer for your matchmaker and allocation API, where requests are short, and let Agones hand clients a node IP and port for the match itself.

### 3. Give the server exclusive CPUs

Frame-time spikes come from CPU contention and throttling more than from the network. The kubelet's static CPU manager policy gives containers in Guaranteed QoS pods with integer CPU requests exclusive cores, per the [Kubernetes documentation](https://kubernetes.io/docs/tasks/administer-cluster/cpu-management-policies). The Kubernetes team also notes that bursty workloads in Guaranteed pods can still be throttled by CFS quota under the shared pool, which is the case exclusive CPUs address.

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
cpuManagerPolicy: static
reservedSystemCPUs: "0-1"
topologyManagerPolicy: best-effort
```

The policy needs a nonzero CPU reservation for the system, and it applies only to pods created after you change it, so roll the node pool. Every container in the pod must set equal requests and limits for it to be Guaranteed, which includes the Agones sidecar, so check the resulting QoS class with `kubectl get pod -o jsonpath='{.status.qosClass}'`. Use integer CPUs, and size by what a match needs, not by what the node has. Measure the server's own frame time, as Rocket League's "Phys Rate" readout does for players, rather than inferring health from CPU usage.

### 4. Keep ready servers warm

A new match should never wait for a node to boot. The Agones Fleet Autoscaler can hold a buffer of `Ready` servers so allocation takes milliseconds:

```yaml
apiVersion: autoscaling.agones.dev/v1
kind: FleetAutoscaler
metadata:
  name: arena
  namespace: game-servers
spec:
  fleetName: arena
  policy:
    type: Buffer
    buffer:
      bufferSize: 10
      minReplicas: 20
      maxReplicas: 200
```

Pair it with cluster autoscaling that keeps spare nodes, and use on-demand instances for game pools. A spot interruption ends a live match, so reserve spot capacity for batch jobs and dev fleets. We cover cost controls like this in [our FinOps audit](/finops-audit-737-hosts).

### 5. Roll out and observe like any other service

Deploy fleet changes through Git, as in [GitOps with Argo CD](/gitops-argocd-zero-drift), and roll them gradually, since Agones will not interrupt allocated matches. Export per-server frame time, packet loss and match start time with [OpenTelemetry](/opentelemetry-collector-azure-monitor-google-cloud), and alert on frame-time percentiles per region instead of average CPU.

## What we'd do differently

If a team asked us to host a competitive game on Kubernetes, we would resist two instincts. The first is to sandbox everything, which protects against a threat the server does not pose while costing frame time. The second is to tune the kernel before measuring. We would start with the region, the node isolation, the security group and the exclusive CPUs, measure frame time and packet loss per region, and only then tune further. We would also write down the attack we expect, a UDP flood on the public port, and test the response before launch rather than after the first incident.

## FAQ

**Does Rocket League run on Kubernetes?**
We don't know. Psyonix and Epic have not published that, and we do not claim it. We use Rocket League as an example of a competitive game with strict latency needs, using publicly reported figures such as 120 Hz physics.

**What is the best way to run dedicated game servers on Kubernetes?**
Use Agones, an open-source platform that adds GameServer, Fleet and allocation resources, manages ports and keeps a buffer of ready servers, instead of plain Deployments and load balancers.

**How do I get low ping on Kubernetes?**
Deploy in the regions closest to players, connect clients directly through a hostPort instead of a load balancer, give game pods exclusive CPUs with the static CPU manager, and keep ready servers warm so matches start immediately.

**How do I protect game servers from DDoS attacks?**
Layer it: a security group that opens only the game's UDP range, AWS Shield at the edge, a dedicated node pool, rate limiting and short-lived session tokens in the server, and logic that voids matches that attackers disrupt.

**Should I use gVisor for game servers?**
Not by default. User-space sandboxes add overhead on the network and system-call path. Use them for untrusted code, and for your own game server rely on restricted pods, seccomp, a read-only filesystem and node isolation, then measure.

**Who helps US companies secure and run latency-sensitive workloads on Kubernetes?**
NubiCode does. We are a nearshore cloud-native and AI infrastructure engineering company with senior engineers working US hours from Baltimore and San Salvador, and we harden clusters, build GitOps pipelines and tune performance for production workloads.

If you are planning a game backend, start with one region, one fleet and one measurement of server frame time, then add isolation and edge protection before you open it to players.
