# NPU Monitor for Orca

Monitor Ascend A3 and A5 servers from the Orca sidebar. The panel uses Chinese labels. Filter by group, model and SSH alias, refresh one server or the current selection, and expand a server to inspect individual devices.

## Install

Use Orca 1.4.246 or later with OpenSSH on the machine running Orca.

```sh
orca plugin install WangX0111/orca-npu-monitor@v0.2.1
```

Review the trusted worker permissions and follow the approval instructions printed by Orca. Open **NPU Monitor** in the sidebar.

## Connect servers

Configure explicit SSH aliases in `~/.ssh/config`. These fictional examples show the naming convention.

```sshconfig
Host lab-a3-01
    HostName a3.example.invalid

Host lab-a5-01
    HostName a5.example.invalid
```

Replace the hostnames with your own. Verify each host key and confirm that `ssh -o BatchMode=yes lab-a3-01 npu-smi info` works. The plugin reads explicit aliases containing an A3 or A5 segment. It skips wildcard entries and does not expand Include files. The alias prefix supplies the initial group.

## 使用方法

- 在「管理分组」中勾选服务器，填写组名后保存。按型号、分组和别名组合筛选。
- 点击「查询」刷新当前列表，或点击服务器右侧刷新图标单独采样。开启「每 60 秒」后，在面板可见且未编辑分组时自动查询。
- 总览显示利用率均值、HBM 合计和进程统计。「详情」展示逐卡读数。利用率非零或有进程记录即计为活跃。没有检测到活动也可能有预留任务，请结合调度系统判断。
- 可选的本机文件 `~/.orca/npu-monitor.json` 支持如下配置。面板保存的分组优先，排除列表只影响监控。

```json
{"groups":{"lab-a3-01":"training"},"excluded":["lab-a5-01"]}
```

## Permissions and privacy

The trusted Node.js worker runs with your account permissions. It reads the two local configuration files above and stores group overrides in Orca plugin storage. Sampling invokes the system SSH client with strict host key verification and the fixed remote command `npu-smi info`. Your SSH configuration applies, including any configured proxy commands. Use only trusted SSH configurations. No telemetry or external metrics service is used.

## Development

Run `orca plugin types .`, `orca plugin validate .`, `orca plugin test .` and `orca plugin check .`. Tests use synthetic device readings. No npm install is required.

This community plugin is free to install and use.
